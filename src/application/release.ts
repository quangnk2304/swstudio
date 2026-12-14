import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { StudioError } from "../core/errors/index.js";
import { writeFileAtomic } from "../core/fs/atomic-write.js";
import { bumpOf, changelogSection, nextVersion, prependChangelog, VERSION_FILES, type Bump, type VersionFile } from "../core/release/index.js";
import { approvedCommands } from "./checks.js";
import type { AppContext } from "./environment.js";
import { consumeGrant, distributeHashes, requireHumanGrant } from "./human-actions.js";
import { openProject } from "./open-project.js";
import { walk } from "./scanners.js";

/** Where each stack keeps the app's version: the app's pubspec (not every package's), .xcconfig files, the root package.json. */
function versionFiles(root: string): { file: string; vf: VersionFile }[] {
  return walk(root, 6).flatMap((f) => {
    if (/^(apps\/[^/]+\/)?pubspec\.yaml$/.test(f)) return [{ file: f, vf: VERSION_FILES.pubspec }];
    if (f === "package.json") return [{ file: f, vf: VERSION_FILES["package.json"] }];
    if (f.endsWith(".xcconfig") && /^\s*MARKETING_VERSION\s*=/m.test(readFileSync(path.join(root, f), "utf8"))) return [{ file: f, vf: VERSION_FILES.xcconfig }];
    return [];
  });
}

const git = (root: string, args: string[]) => {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : null;
};

export interface ReleasePlan {
  from: string | null;
  to: string;
  build: number;
  bump: Bump;
  /** The tag the release will get once the Human commits it. */
  tag: string;
  since: string | null;
  files: string[];
  changelog: string;
  applied: boolean;
}

/**
 * `swstudio release prepare` (UPGRADE_PLAN P5, D-097): the next version from the conventional commits since the last
 * tag (or the bump asked), written to every version file of the stack with the next build number, and a changelog
 * section on top of CHANGELOG.md. Nothing is committed, tagged, built or submitted: the Human does that.
 */
export function prepareRelease(ctx: AppContext, input: { bump?: Bump; apply: boolean }): ReleasePlan {
  const { root } = openProject({ ...ctx, line: "product" });
  const files = versionFiles(root);
  const read = files.map((f) => ({ ...f, ...f.vf.read(readFileSync(path.join(root, f.file), "utf8")) }));
  const from = read.map((r) => r.version).filter((v): v is string => Boolean(v)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0] ?? null;
  const since = git(root, ["describe", "--tags", "--abbrev=0"]);
  const subjects = (git(root, ["log", "--pretty=%s", ...(since ? [`${since}..HEAD`] : [])]) ?? "").split("\n").filter(Boolean);
  const bump = input.bump ?? bumpOf(subjects);
  const to = nextVersion(from, bump), build = Math.max(0, ...read.map((r) => r.build ?? 0)) + 1;
  const changelog = changelogSection(to, new Date().toISOString().slice(0, 10), subjects);
  if (input.apply) {
    for (const f of files) writeFileAtomic(path.join(root, f.file), f.vf.write(readFileSync(path.join(root, f.file), "utf8"), to, build));
    const cl = path.join(root, "CHANGELOG.md");
    writeFileAtomic(cl, prependChangelog(existsSync(cl) ? readFileSync(cl, "utf8") : null, changelog));
  }
  return { from, to, build, bump, tag: `v${to}`, since, files: [...files.map((f) => f.file), "CHANGELOG.md"], changelog, applied: input.apply };
}

/**
 * `swstudio release distribute <platform>` (D-097): runs the approved `distribute` command (TestFlight, Play internal
 * testing, Firebase App Distribution, a web preview…) for acceptance. It sends a build out, so only the Human
 * runs it: inside Claude Code only with the Human's one-time grant (`/swstudio-distribute <platform>` or `gửi build <platform>`).
 */
export function distributeBuild(ctx: AppContext, platform: string): { platform: string; command: string; exitCode: number | null; tail: string } {
  const product = openProject({ ...ctx, line: "product" });
  // It uploads a build, which only the Human decides (D-097): inside Claude Code it needs the Human's one-time grant (D-113).
  const grant = requireHumanGrant(ctx, product.root, "distribute", platform, distributeHashes(product));
  const rel = product.workflow.spec_files?.commands;
  const approved = rel ? approvedCommands(product, rel) : { reason: "the workflow names no commands file" };
  if ("reason" in approved) throw new StudioError("InputInvalid", { what: "No approved distribute command.", why: approved.reason, next: "Add `distribute` for the platform to docs/spec/commands.yaml and approve it." });
  const command = approved.commands.platforms[platform]?.distribute;
  if (!command) throw new StudioError("InputInvalid", { what: `No distribute command for ${platform}.`, why: `docs/spec/commands.yaml has none under platforms.${platform}.`, next: "Add it at architecture (the starters document one per platform) and approve it." });
  const r = spawnSync("/bin/sh", ["-c", command], { cwd: product.root, env: ctx.env as NodeJS.ProcessEnv, encoding: "utf8", timeout: 60 * 60_000, maxBuffer: 64 * 1024 * 1024 });
  consumeGrant(product.root, grant);
  return { platform, command, exitCode: r.status, tail: `${r.stdout ?? ""}${r.stderr ?? ""}`.trimEnd().split("\n").slice(-30).join("\n") };
}

const MARK = "# Generated by swstudio ci generate (D-097). Regenerate instead of editing; remove this line to keep your own edits.";

/**
 * `swstudio ci generate` (UPGRADE_PLAN P5, D-097): the project's GitHub Actions from its approved commands: one job per
 * platform running test and lint on a fitting runner, secret and dependency scans, and a PR review by the Claude Code
 * GitHub Action. A file without the generated mark is the Human's and is left alone.
 */
export function generateProjectCi(ctx: AppContext, input: { apply: boolean }): { files: { path: string; written: boolean; reason?: string }[] } {
  const product = openProject({ ...ctx, line: "product" });
  const rel = product.workflow.spec_files?.commands;
  const approved = rel ? approvedCommands(product, rel) : { reason: "the workflow names no commands file" };
  if ("reason" in approved) throw new StudioError("InputInvalid", { what: "The project's commands are not approved yet.", why: approved.reason, next: "Approve the architecture gate first: CI runs the approved commands only." });
  const flutter = existsSync(path.join(product.root, "melos.yaml")) || existsSync(path.join(product.root, "pubspec.yaml"));
  const node = existsSync(path.join(product.root, "package.json"));
  const q = (s: string) => JSON.stringify(s);
  const jobs = Object.entries(approved.commands.platforms).filter(([, c]) => c.test || c.lint).map(([platform, c]) => [
    `  ${platform.replace(/[^A-Za-z0-9_-]/g, "-")}:`,
    `    runs-on: ${/^(ios|macos)$/.test(platform) ? "macos-latest" : "ubuntu-latest"}`,
    "    steps:",
    "      - uses: actions/checkout@v4",
    ...(flutter ? ["      - uses: subosito/flutter-action@v2", "        with:", "          channel: stable", "      - run: dart pub global activate melos && melos bootstrap"] : []),
    ...(node ? ["      - uses: actions/setup-node@v4", "        with:", "          node-version: 22", "      - run: npm ci"] : []),
    ...(c.lint ? [`      - run: ${q(c.lint)}`] : []),
    ...(c.test ? [`      - run: ${q(c.test)}`] : []),
  ].join("\n"));
  const checks = [MARK, "name: swstudio checks", "", "on:", "  pull_request:", "  push:", "    branches: [main]", "", "permissions:", "  contents: read", "", "jobs:",
    ...jobs,
    "  secrets:", "    runs-on: ubuntu-latest", "    steps:", "      - uses: actions/checkout@v4", "        with:", "          fetch-depth: 0", "      - uses: gitleaks/gitleaks-action@v2", "        env:", "          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}",
    "  dependencies:", "    uses: google/osv-scanner-action/.github/workflows/osv-scanner-reusable.yml@v2.0.0", "    permissions:", "      contents: read", "      security-events: write", "      actions: read",
    ""].join("\n");
  const review = [MARK, "name: swstudio review", "", "on:", "  pull_request:", "    types: [opened, synchronize]", "", "permissions:", "  contents: read", "  pull-requests: write", "  id-token: write", "", "jobs:", "  review:",
    "    runs-on: ubuntu-latest", "    steps:", "      - uses: actions/checkout@v4", "        with:", "          fetch-depth: 1", "      - uses: anthropics/claude-code-action@v1", "        with:",
    "          claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}",
    "          prompt: |",
    "            Review this pull request in two passes, like the studio's reviewer agent: first against docs/spec (requirements,",
    "            architecture, design tokens) and the project's CLAUDE.md or AGENTS.md rules; then for bugs, security and missing",
    "            tests. Comment only findings that must be fixed or are likely bugs, each with file and line.",
    ""].join("\n");
  const files = [{ path: ".github/workflows/swstudio-checks.yml", text: checks }, { path: ".github/workflows/swstudio-review.yml", text: review }];
  return {
    files: files.map((f) => {
      const abs = path.join(product.root, f.path);
      if (existsSync(abs) && !readFileSync(abs, "utf8").startsWith(MARK)) return { path: f.path, written: false, reason: "exists without the generated mark (yours): left alone" };
      if (input.apply) { mkdirSync(path.dirname(abs), { recursive: true }); writeFileAtomic(abs, f.text); }
      return { path: f.path, written: input.apply };
    }),
  };
}

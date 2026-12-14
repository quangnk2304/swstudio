import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadRegistry, resolveWorkflow } from "../../src/core/registry/index.js";
import { validArtifact } from "../helpers/fixtures.js";
import { studio } from "../helpers/studio.js";
import { encodePng } from "../helpers/png.js";
import { tempDir, writeFile } from "../helpers/tmp.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

const product = resolveWorkflow(loadRegistry([REPO_WORKFLOWS]), { id: "software", version: "2.0.0" });
const TOKENS = JSON.stringify({ color: { $type: "color", surface: { $value: "#FFFFFF" }, "on-surface": { $value: "#EEEEEE" }, brand: { $value: "#2E7D32" } }, spacing: { $type: "dimension", md: { $value: "16px" } }, radius: { $type: "dimension", card: { $value: "8px" } } });
const COMMANDS = "schema_version: 1\nplatforms:\n  web:\n    test: echo tests-ran\n    lint: exit 3\n" +
  "    a11y: >-\n      echo '{\"violations\":[{\"id\":\"color-contrast\",\"impact\":\"serious\",\"nodes\":[1,2]}]}' > \"$SWSTUDIO_CHECK_OUT\"\n" +
  "    perf: >-\n      echo '{\"metrics\":{\"startup_ms\":1800,\"app_size_mb\":42}}' > \"$SWSTUDIO_CHECK_OUT\"\n" +
  "    screens: cp docs/spec/design/screens/home-default.png \"$SWSTUDIO_CHECK_OUT/\"\n" +
  "    distribute: echo uploaded-build\n" +
  "budgets:\n  web:\n    startup_ms: 1500\n    app_size_mb: 50\n";

/** A software@2.0.0 project walked through the spec and design gates, so commands.yaml and the tokens are approved. */
async function architected() {
  const s = studio([REPO_WORKFLOWS]);
  expect((await s.run(["new", "-n", "Checks", "-i", "idea=x"])).code).toBe(0);
  const root = s.project("checks");
  const run = (argv: string[]) => s.run(argv, { cwd: root });
  for (const stage of product.stages.slice(0, product.stages.findIndex((st) => st.id === "design") + 1)) {
    for (const o of stage.outputs) writeFile(root, o, o.endsWith("tokens.json") ? TOKENS : o.endsWith("commands.yaml") ? COMMANDS : validArtifact(stage.id));
    if (stage.id === "tech") expect((await run(["check", "--json"])).stdout).toContain('"summary": "gate spec is not approved yet"');
    expect((await run(["next"])).code).toBe(0);
    if (stage.gate) expect((await run(["approve"])).code).toBe(0);
  }
  return { s, root, run };
}

describe("swstudio check", () => {
  it("runs the approved commands and every check, and writes the report the AI reuses", async () => {
    const { root, run } = await architected();
    writeFile(root, "src/theme.css", "a { color: #2E7D32; background: #ABCDEF; padding: 16px 13px; border-radius: 6px; }\n");
    writeFile(root, "lib/home.dart", "Text(l10n.hello)\n");
    writeFile(root, "src/generated.dart", "// Generated from docs/spec/design/tokens.json. Do not edit by hand.\nconst c = Color(0xFF999999);\n");
    writeFile(root, "test/fixture.ts", "const c = '#654321';\n");
    writeFile(root, "docs/spec/design/screens/home-default.png", encodePng(8, 16, () => [255, 255, 255, 255]));
    writeFile(root, "docs/spec/design/screens/login-default.png", encodePng(8, 16, () => [0, 0, 0, 255]));
    writeFile(root, "lib/l10n/app_en.arb", JSON.stringify({ hello: "Hello", "@hello": {}, bye: "Bye" }));
    writeFile(root, "lib/l10n/app_vi.arb", JSON.stringify({ hello: "Xin chào" }));

    const r = await run(["check"]);
    expect(r.code).toBe(1);
    expect(r.stdout).toMatch(/test:web\s+pass\s+echo tests-ran → exit 0/);
    expect(r.stdout).toMatch(/lint:web\s+fail\s+exit 3 → exit 3/);
    expect(r.stdout).toMatch(/visual:web\s+warn\s+1 of 2 screen\(s\) at least 90% alike to the design/);
    expect(r.stdout).toMatch(/a11y:web\s+fail\s+1 accessibility finding\(s\), 1 critical or serious/);
    expect(r.stdout).toMatch(/perf:web\s+fail\s+1 budget\(s\) missed: startup_ms 1800 > 1500/);
    expect(r.stdout).toMatch(/contrast\s+fail\s+1 of 1 text\/background pair\(s\) below WCAG AA/);
    expect(r.stdout).toMatch(/token-drift\s+warn\s+1 file\(s\) with colors, spacing, radii not in docs\/spec\/design\/tokens.json/);
    expect(r.stdout).toMatch(/l10n-unused\s+warn\s+1 translation key\(s\) no code uses/);
    expect(r.stdout).toMatch(/l10n\s+fail\s+1 missing translation\(s\) in 2 locale file\(s\)/);
    expect(r.stdout).toContain("Full results: .swstudio/checks/latest.json");

    const report = JSON.parse(readFileSync(path.join(root, ".swstudio/checks/latest.json"), "utf8"));
    expect(report.results.find((x: { id: string }) => x.id === "test:web").details[0]).toMatchObject({ command: "echo tests-ran", exitCode: 0, tail: "tests-ran" });
    expect(report.results.find((x: { id: string }) => x.id === "token-drift").details).toEqual([{ file: "src/theme.css", colors: ["#ABCDEF"], spacing: [13], radius: [6] }]);
    expect(readFileSync(path.join(root, ".gitignore"), "utf8")).toContain(".swstudio/checks/");
    expect((await run(["check", "--no-commands"])).stdout).toMatch(/commands\s+skipped\s+skipped \(--no-commands\)/);

    writeFile(root, "docs/spec/commands.yaml", "schema_version: 1\nplatforms:\n  web:\n    test: touch pwned\n");
    expect((await run(["check"])).stdout).toContain("docs/spec/commands.yaml changed after gate spec; approve it again first");
  }, 60_000);

  it("prepares a release, distributes only for the Human, and generates the project CI (D-097)", async () => {
    const { s, root, run } = await architected();
    writeFile(root, "apps/app/pubspec.yaml", "name: app\nversion: 1.2.0+5\n");
    writeFile(root, "packages/core/pubspec.yaml", "name: core\nversion: 0.0.1\n");
    const git = (args: string[]) => spawnSync("git", args, { cwd: root, encoding: "utf8" });
    git(["add", "-A"]); git(["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "chore: base"]); git(["tag", "v1.2.0"]);
    writeFile(root, "apps/app/lib/search.dart", "// search\n");
    git(["add", "-A"]); git(["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "feat(search): find cafés"]);

    const dry = JSON.parse((await run(["release", "prepare", "--dry-run", "--json"])).stdout);
    expect(dry).toMatchObject({ from: "1.2.0", to: "1.3.0", build: 6, bump: "minor", tag: "v1.3.0", since: "v1.2.0", files: ["apps/app/pubspec.yaml", "CHANGELOG.md"], applied: false });
    expect(readFileSync(path.join(root, "apps/app/pubspec.yaml"), "utf8")).toContain("1.2.0+5");
    expect((await run(["release", "prepare"])).stdout).toContain("1.2.0 → 1.3.0 (minor, build 6)");
    expect(readFileSync(path.join(root, "apps/app/pubspec.yaml"), "utf8")).toContain("version: 1.3.0+6");
    expect(readFileSync(path.join(root, "packages/core/pubspec.yaml"), "utf8")).toContain("version: 0.0.1");
    expect(readFileSync(path.join(root, "CHANGELOG.md"), "utf8")).toContain("### Features\n\n- find cafés");

    const claude = { CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: "s1" };
    expect((await s.run(["release", "distribute", "web"], { cwd: root, env: claude })).stderr).toContain("needs the Human");
    // From the phone (D-113): the Human types `gửi build web`; the hook grants exactly one distribute of that platform.
    const prompt = "gửi build web";
    const transcript = writeFile(tempDir(), "t.jsonl", `${JSON.stringify({ type: "user", message: { role: "user", content: prompt } })}\n`);
    const granted = await s.run(["hook", "user-prompt-submit"], { cwd: root, stdin: JSON.stringify({ session_id: "s1", transcript_path: transcript, prompt }) });
    expect(JSON.parse(granted.stdout).hookSpecificOutput.additionalContext).toContain("Run `swstudio release distribute web` once");
    expect((await s.run(["release", "distribute", "web"], { cwd: root, env: claude })).stdout).toContain("echo uploaded-build → exit 0");
    expect((await s.run(["release", "distribute", "web"], { cwd: root, env: claude })).stderr).toContain("needs the Human");
    expect((await run(["release", "distribute", "web"])).stdout).toContain("echo uploaded-build → exit 0");

    expect((await run(["ci", "generate"])).stdout).toContain("wrote .github/workflows/swstudio-checks.yml");
    const ci = readFileSync(path.join(root, ".github/workflows/swstudio-checks.yml"), "utf8");
    expect(ci).toContain('run: "echo tests-ran"');
    expect(ci).toContain("gitleaks/gitleaks-action@v2");
    expect(readFileSync(path.join(root, ".github/workflows/swstudio-review.yml"), "utf8")).toContain("anthropics/claude-code-action@v1");
    writeFile(root, ".github/workflows/swstudio-review.yml", "name: mine\n");
    expect((await run(["ci", "generate"])).stdout).toContain("skipped .github/workflows/swstudio-review.yml (exists without the generated mark");
  }, 60_000);
});

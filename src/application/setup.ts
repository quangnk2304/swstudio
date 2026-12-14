import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveConfigPath } from "../core/config/index.js";
import { isStudioError, StudioError } from "../core/errors/index.js";
import { writeFileAtomic } from "../core/fs/atomic-write.js";
import { toYaml } from "../core/fs/yaml.js";
import { currentStage } from "../core/state/transitions.js";
import { syncClaudeConfig } from "./claude-config.js";
import { loadEnvironment, type AppContext } from "./environment.js";
import { latestModel } from "./ledger.js";
import { openProject } from "./open-project.js";
import { SCANNERS } from "./scanners.js";

/**
 * Oldest Claude Code with every feature the generated config uses: the hook `if` filter (v2.1.85).
 * Raise it when a phase starts using a newer feature (D-063).
 */
export const MIN_CLAUDE_CODE_VERSION = "2.1.85";

/** Workflows shipped with this studio (resolves from both src/application and dist/application). */
export const BUNDLED_WORKFLOWS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../workflows");

export type CheckId = "config" | "swstudio-on-path" | "claude-code" | "git-identity" | "gh-auth" | "claude-config" | "gitleaks" | "osv-scanner" | "coordinator-model";

export interface DoctorCheck {
  id: CheckId;
  ok: boolean;
  /** error: the studio does not work; warn: one feature is missing. */
  level: "error" | "warn";
  detail: string;
  /** What to do when not ok. */
  fix: string;
}

export interface DoctorReport {
  ok: boolean;
  checks: DoctorCheck[];
}

function output(env: AppContext["env"], cmd: string, args: string[], cwd?: string): string | null {
  try {
    return execFileSync(cmd, args, { cwd, env: env as NodeJS.ProcessEnv, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 10_000 }).trim();
  } catch {
    return null;
  }
}

const compareVersions = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/** `swstudio doctor`: what the studio and the generated Claude config need on this machine. Read-only. */
export function runDoctor(ctx: AppContext): DoctorReport {
  const checks: DoctorCheck[] = [];
  const add = (id: CheckId, ok: boolean, level: DoctorCheck["level"], detail: string, fix: string) => checks.push({ id, ok, level, detail, fix });

  try {
    const { config } = loadEnvironment(ctx);
    add("config", true, "error", config.path, "");
  } catch (error) {
    if (!isStudioError(error)) throw error;
    add("config", false, "error", error.what, "Run `swstudio setup`.");
  }

  const which = output(ctx.env, "sh", ["-c", "command -v swstudio"]);
  add("swstudio-on-path", which !== null && which !== "", "error", which || "not found", "The generated hooks call `swstudio`: run `pnpm add -g \"link:$PWD\"` in the studio folder.");

  const claude = output(ctx.env, "claude", ["--version"]);
  const version = /(\d+\.\d+\.\d+)/.exec(claude ?? "")?.[1];
  add(
    "claude-code",
    version !== undefined && compareVersions(version, MIN_CLAUDE_CODE_VERSION) >= 0,
    "error",
    version ? `Claude Code ${version} (minimum ${MIN_CLAUDE_CODE_VERSION})` : "Claude Code not found",
    `Install or update Claude Code to ${MIN_CLAUDE_CODE_VERSION} or later (\`claude update\`).`,
  );

  const name = output(ctx.env, "git", ["config", "user.name"]);
  const email = output(ctx.env, "git", ["config", "user.email"]);
  add("git-identity", Boolean(name && email), "warn", name && email ? `${name} <${email}>` : "user.name or user.email not set", "Run `git config --global user.name \"…\"` and `git config --global user.email \"…\"`; stage commits need them.");

  const gh = output(ctx.env, "gh", ["auth", "status"]);
  add("gh-auth", gh !== null, "warn", gh === null ? "gh missing or not logged in" : "logged in", "Pull request features need `gh auth login` (run it yourself).");

  // Scanners `swstudio check` and the verify stage run when installed (UPGRADE_PLAN §6, P5).
  for (const tool of SCANNERS) {
    const found = output(ctx.env, "sh", ["-c", `command -v ${tool.id}`]);
    add(tool.id, Boolean(found), "warn", found || "not installed", `Install it: \`${tool.install}\`.`);
  }

  try {
    const sync = syncClaudeConfig(ctx, { apply: false });
    add("claude-config", sync.changes.length === 0, "warn", sync.changes.length ? `out of date: ${sync.changes.map((c) => c.path).join(", ")}` : "in sync", "Run `swstudio claude sync`.");
  } catch (error) {
    if (!isStudioError(error) || error.code !== "ProjectNotFound") throw error;
  }

  // D-094: the studio's agents are all Opus; the coordinator (the session you drive) should be too. Its model is not
  // visible to the CLI, so the latest answer in this project's own transcripts stands for it.
  try {
    const project = openProject({ ...ctx, line: "product" });
    const latest = latestModel(project.root, ctx.env);
    if (latest) add("coordinator-model", /opus/i.test(latest.model), "warn", `${latest.model} (latest session here, ${latest.at.slice(0, 16).replace("T", " ")})`, "Switch the coordinator session to Opus (`/model opus`): the stage agents are Opus and the coordinator plans their work.");
  } catch (error) {
    if (!isStudioError(error)) throw error;
  }

  return { ok: checks.every((c) => c.ok || c.level === "warn"), checks };
}

export interface SetupResult {
  configPath: string;
  /** True when this run wrote the config. */
  created: boolean;
  doctor: DoctorReport;
}

/**
 * `swstudio setup`: creates the user config when missing (projects folder + bundled workflows),
 * then runs doctor. Re-runnable; an existing config is never changed.
 */
export function runSetup(ctx: AppContext, input: { projectsRoot?: string }): SetupResult {
  const configPath = resolveConfigPath(ctx.env);
  let created = false;
  if (!existsSync(configPath)) {
    if (!input.projectsRoot?.trim()) {
      throw new StudioError("InputInvalid", {
        what: "No projects folder given.",
        why: `${configPath} does not exist yet, and the studio needs to know where projects live.`,
        next: "Run `swstudio setup --projects-root <folder>`.",
      });
    }
    const projectsRoot = path.resolve(ctx.cwd, input.projectsRoot);
    if (!existsSync(projectsRoot)) {
      throw new StudioError("InputInvalid", {
        what: `Projects folder ${projectsRoot} does not exist.`,
        why: "The studio never creates the projects folder implicitly.",
        next: "Create it, then run `swstudio setup` again.",
      });
    }
    mkdirSync(path.dirname(configPath), { recursive: true });
    writeFileAtomic(configPath, toYaml({ projects_root: projectsRoot, workflow_roots: [BUNDLED_WORKFLOWS] }));
    created = true;
  }
  return { configPath, created, doctor: runDoctor(ctx) };
}

export interface WorkSession {
  root: string;
  stage: string;
  /** Short line for the session; the skill fetches the Prompt Package itself (deep links truncate long text). */
  prompt: string;
  /** Claude Desktop deep link: prefills the prompt; the Human presses send. */
  desktopUrl: string;
  /** Terminal command, run in `root`. */
  terminal: { command: string; args: string[] };
}

/** `swstudio work`: open an interactive Claude Code session on the current stage (mode `work`, UPGRADE_PLAN §7). */
/** `override` replaces the work prompt, e.g. with the coordinator's for `run --desktop`. */
/** `swstudio remote`: Remote Control for this project, so the Human can drive it from the phone (D-071). */
export function remoteSession(ctx: AppContext): { root: string; command: string; args: string[] } {
  const project = openProject(ctx);
  return { root: project.root, command: "claude", args: ["remote-control", "--spawn", "worktree", "--name", project.meta.project.name] };
}

export function workSession(ctx: AppContext, override?: string): WorkSession {
  const project = openProject(ctx);
  const stage = currentStage(project.workflow, project.state).id;
  const prompt = override ?? `Use skill \`swstudio-stage\` for stage \`${stage}\`.`;
  return {
    root: project.root,
    stage,
    prompt,
    desktopUrl: `claude://code/new?q=${encodeURIComponent(prompt)}&folder=${encodeURIComponent(project.root)}`,
    terminal: { command: "claude", args: [prompt] },
  };
}

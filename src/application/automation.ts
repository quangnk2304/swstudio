import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import path from "node:path";
import { StudioError } from "../core/errors/index.js";
import { writeFileAtomic } from "../core/fs/atomic-write.js";
import { readYamlFile, toYaml } from "../core/fs/yaml.js";
import { appendHistory } from "../core/history/index.js";
import { CHANGES_DIR, STUDIO_DIR } from "../core/project/index.js";
import { currentStage } from "../core/state/transitions.js";
import { parseTasks, TaskStateSchema, type PlannedTask, type TaskState, type TaskStatus } from "../core/tasks/index.js";
import { CommandsSchema } from "../core/checks/index.js";
import type { AppContext } from "./environment.js";
import { getProjectStatus } from "./project-commands.js";
import { workSession, type WorkSession } from "./setup.js";
import { budgetTokens, usageOf } from "../core/ledger/index.js";
import { stageTokens } from "./ledger.js";
import { openProject, withProjectLock, type OpenProject } from "./open-project.js";
import { WORKFLOW_FILES } from "./workflow-assets.js";
import { STUDIO_SETTINGS } from "./claude-assets.js";

// ---------------------------------------------------------------------------------------------------------------
// Task progress, kept outside the gate-locked tasks.md.

export const taskStateFile = (p: OpenProject) => (p.change ? `${CHANGES_DIR}/${p.change.change.id}/tasks.yaml` : `${STUDIO_DIR}/tasks.yaml`);

export interface TaskView extends PlannedTask {
  status: TaskStatus;
  branch: string | null;
  rounds: number;
  note: string | null;
}

export interface TaskList {
  file: string;
  stateFile: string;
  /** The integration branch task branches merge into (`swstudio/<line>`). */
  integrationBranch: string;
  line: string;
  tasks: TaskView[];
  pending: TaskView[];
}

function readTaskState(root: string, rel: string): TaskState {
  if (!existsSync(path.join(root, rel))) return { schema_version: 1, tasks: {} };
  const parsed = readYamlFile(path.join(root, rel), TaskStateSchema);
  if (!parsed.ok) throw new StudioError("StateInvalid", { what: `${rel} is invalid.`, why: parsed.reason, next: `Restore ${rel} from git history.` });
  return parsed.value;
}

/** `swstudio tasks`: the plan's tasks with their progress. Read-only. */
export function listTasks(ctx: AppContext): TaskList {
  const project = openProject(ctx);
  const file = project.workflow.trace?.tasks;
  if (!file || !existsSync(path.join(project.root, file))) {
    throw new StudioError("ArtifactMissing", {
      what: "There is no task list yet.",
      why: file ? `${file} does not exist.` : `${project.workflow.id}@${project.workflow.version} names no task file.`,
      next: "Finish the planning stage first.",
    });
  }
  const stateFile = taskStateFile(project);
  const state = readTaskState(project.root, stateFile);
  const tasks = parseTasks(readFileSync(path.join(project.root, file), "utf8")).map((t): TaskView => {
    const s = state.tasks[t.id];
    return { ...t, status: s?.status ?? "pending", branch: s?.branch ?? null, rounds: s?.rounds ?? 0, note: s?.note ?? null };
  });
  const line = project.change?.change.id ?? "product";
  return { file, stateFile, integrationBranch: `swstudio/${line}`, line, tasks, pending: tasks.filter((t) => t.status !== "done") };
}

/** `swstudio tasks set <id> <status>`: records a task's progress (the coordinator calls it after each task). */
export function setTask(ctx: AppContext, id: string, input: { status: TaskStatus; branch?: string; rounds?: number; note?: string }): TaskList {
  const list = listTasks(ctx);
  if (!list.tasks.some((t) => t.id === id)) {
    throw new StudioError("InputInvalid", { what: `Task ${id} is not in ${list.file}.`, why: `Its tasks: ${list.tasks.map((t) => t.id).join(", ")}.`, next: "Pass one of them." });
  }
  return withProjectLock(ctx, "tasks", (root) => {
    const state = readTaskState(root, list.stateFile);
    const prev = state.tasks[id];
    state.tasks[id] = {
      status: input.status,
      ...((input.branch ?? prev?.branch) ? { branch: input.branch ?? prev!.branch } : {}),
      ...((input.rounds ?? prev?.rounds) !== undefined ? { rounds: input.rounds ?? prev!.rounds } : {}),
      ...(input.note ? { note: input.note } : {}),
      updated_at: new Date().toISOString(),
    };
    mkdirSync(path.dirname(path.join(root, list.stateFile)), { recursive: true });
    writeFileAtomic(path.join(root, list.stateFile), toYaml(state));
    return listTasks(ctx);
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Headless `swstudio run` (D-071).

export const RUN_FILE = `${STUDIO_DIR}/run.json`;

/** Package registries the headless sandbox may reach, per platform of `commands.yaml`; GitHub always. */
const DOMAINS: Record<string, string[]> = {
  base: ["github.com", "*.github.com", "*.githubusercontent.com", "registry.npmjs.org"],
  ios: ["cdn.cocoapods.org", "*.swift.org", "swiftpackageindex.com"],
  android: ["dl.google.com", "maven.google.com", "repo.maven.apache.org", "plugins.gradle.org", "services.gradle.org"],
  flutter: ["pub.dev", "*.pub.dev", "storage.googleapis.com"],
  web: ["registry.yarnpkg.com"],
};

/**
 * Sandbox for headless runs (UPGRADE_PLAN D-049): shell commands write only the project, its temp dir and the build
 * caches of the platforms; no `~/.ssh` or `~/.aws`; network only to package registries; grants stay read-only.
 */
export function sandboxSettings(project: OpenProject, extraDomains: string[]): Record<string, unknown> {
  let platforms: string[] = [];
  const commands = project.workflow.spec_files?.commands;
  if (commands && existsSync(path.join(project.root, commands))) {
    const parsed = readYamlFile(path.join(project.root, commands), CommandsSchema);
    if (parsed.ok) platforms = Object.keys(parsed.value.platforms);
  }
  const flutter = existsSync(path.join(project.root, "pubspec.yaml"));
  const domains = [...DOMAINS["base"]!, ...platforms.flatMap((p) => DOMAINS[p] ?? []), ...(flutter ? DOMAINS["flutter"]! : []), ...extraDomains];
  return {
    // The studio's allow and deny rules again: Claude Code ignores the project's own permissions.allow until the folder
    // is trusted, but honours rules passed with --settings (seen in real `claude -p` sessions, D-080).
    // Web research tools too: with nobody to ask, a headless run would otherwise be refused every search (D-080).
    permissions: { allow: [...STUDIO_SETTINGS.permissions.allow, "WebSearch", "WebFetch"], deny: STUDIO_SETTINGS.permissions.deny },
    sandbox: {
      enabled: true,
      // swstudio writes .swstudio/ (lock, state, history), which the sandbox derives as write-denied from the Edit deny
      // rule; it runs outside the sandbox and stays guarded by its hooks and the allow list (D-080).
      // "swstudio *" covers it with arguments; a call that chains another command stays sandboxed (Claude Code docs).
      excludedCommands: ["swstudio *"],
      failIfUnavailable: true,
      autoAllowBashIfSandboxed: true,
      allowUnsandboxedCommands: false,
      network: { allowedDomains: [...new Set(domains)] },
      filesystem: {
        allowWrite: ["~/.pub-cache", "~/.gradle", "~/.npm", "~/.cache", "~/Library/Caches", "~/Library/Developer"],
        denyWrite: [`${STUDIO_DIR}/grants`],
        denyRead: ["~/.ssh", "~/.aws", "~/.gnupg"],
      },
    },
  };
}

export interface StageRun {
  stage: string;
  outcome: "advanced" | "gate" | "completed" | "needs-input" | "not-finished" | "error";
  /** The agent's last message (its question when it needs input). */
  message: string;
  sessionId: string | null;
  /** Dollars as `claude -p` reports them: real only on an API key (`budget.billing: api`), else null. */
  costUsd: number | null;
  /** Fresh tokens (input, output, cache writes) of this stage run. */
  tokens: number | null;
}

export interface RunResult {
  root: string;
  runs: StageRun[];
  /** Why the run stopped, for the Human. */
  stopped: string;
}

export function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export interface RunMarker {
  pid: number;
  host: string;
  started_at: string;
}

export function runMarker(root: string): RunMarker | null {
  try {
    const marker = JSON.parse(readFileSync(path.join(root, RUN_FILE), "utf8")) as RunMarker;
    return marker.host === hostname() && !pidAlive(marker.pid) ? null : marker;
  } catch {
    return null;
  }
}

function notify(env: AppContext["env"], text: string): void {
  // macOS notification for unattended runs; set SWSTUDIO_NO_NOTIFY=1 to silence (tests, CI).
  if (process.platform !== "darwin" || env["SWSTUDIO_NO_NOTIFY"]) return;
  spawnSync("osascript", ["-e", `display notification ${JSON.stringify(text)} with title "swstudio"`], { timeout: 5000 });
}

/** The generated workflows must be exactly the studio's: an edited one (by hand or by an AI) is refused. */
function assertWorkflowsIntact(root: string): void {
  const changed = Object.entries(WORKFLOW_FILES).filter(([p, content]) => !existsSync(path.join(root, p)) || readFileSync(path.join(root, p), "utf8") !== content).map(([p]) => p);
  if (changed.length) {
    throw new StudioError("StateConflict", {
      what: `Workflow files are missing or edited: ${changed.join(", ")}.`,
      why: "`swstudio run` only starts the studio's own workflows, so an edited script cannot widen what agents do.",
      next: "Review the change, then run `swstudio claude sync` to restore them.",
    });
  }
}

const RUN_PROMPT = (stage: string) =>
  `Use skill swstudio-run for exactly one stage: the current stage \`${stage}\`. Do not start another stage. ` +
  "When its outputs are written and checked, run `swstudio next` and stop. " +
  "If you need a decision or information from the Human, write one line `NEEDS_INPUT: <question>` and stop.";

/**
 * `swstudio run [--until <stage>]` (headless): one `claude -p` session per stage, each in the sandbox and under the
 * budget cap; stops at every gate, at a stage the Human does, when the agent needs input, or when a stage does not finish.
 * Never approves. One run per project at a time (`.swstudio/run.json`).
 */
/** The question the current stage's last headless run stopped on (`NEEDS_INPUT`), if it is still open. */
export function pendingQuestion(ctx: AppContext): { stage: string; session: string; question: string; ts: string } | null {
  const project = openProject(ctx);
  const line = project.change?.change.id;
  const stage = currentStage(project.workflow, project.state).id;
  const file = path.join(project.root, STUDIO_DIR, "history.jsonl");
  if (!existsSync(file)) return null;
  let found: { stage: string; session: string; question: string; ts: string } | null = null;
  for (const l of readFileSync(file, "utf8").split("\n")) {
    let r: { event?: string; stage?: string; outcome?: string; session?: string | null; question?: string; ts?: string; change?: string };
    try {
      r = JSON.parse(l);
    } catch {
      continue;
    }
    if (r.change !== line || r.stage !== stage) continue;
    if (r.event === "AGENT_RUN") found = r.outcome === "needs-input" && r.session && r.question ? { stage, session: r.session, question: r.question, ts: r.ts ?? "" } : null;
    else if (r.event === "STAGE_ENTERED" || r.event === "STAGE_COMPLETED") found = null;
  }
  return found;
}

export function runHeadless(ctx: AppContext, input: { until?: string; maxStages?: number; answer?: string }): RunResult {
  const project = openProject(ctx);
  const { root } = project;
  // The Human's answer to the question the last run stopped on: the same session carries on with it (D-082).
  const resume = input.answer === undefined ? null : pendingQuestion(ctx);
  if (input.answer !== undefined && (!resume || !input.answer.trim())) {
    throw new StudioError("InputInvalid", {
      what: resume ? "The answer is empty." : "No question from the agent is waiting in this stage.",
      why: resume ? `The agent asked: ${resume.question}` : "Only a headless run that stopped with NEEDS_INPUT can be answered.",
      next: resume ? 'Run `swstudio run --answer "<your answer>"`.' : "Run `swstudio run` to start the stage.",
    });
  }
  if (input.until && !project.workflow.stages.some((s) => s.id === input.until)) {
    throw new StudioError("InputInvalid", { what: `Unknown stage "${input.until}".`, why: `Stages: ${project.workflow.stages.map((s) => s.id).join(", ")}.`, next: "Pass one of them with --until." });
  }
  const marker = runMarker(root);
  if (marker && marker.pid !== process.pid) {
    throw new StudioError("ProjectBusy", { what: `A run is already going (pid ${marker.pid} on ${marker.host}, since ${marker.started_at}).`, why: "One run per project at a time.", next: "Wait for it, or stop it with `swstudio run --stop`." });
  }
  assertWorkflowsIntact(root);
  writeFileSync(path.join(root, RUN_FILE), JSON.stringify({ pid: process.pid, host: hostname(), started_at: new Date().toISOString() } satisfies RunMarker));
  const runs: StageRun[] = [];
  let runTokens = 0;
  let stopped = "";
  try {
    for (let n = 0; ; n++) {
      const status = getProjectStatus(ctx);
      const open = openProject(ctx);
      const stage = currentStage(open.workflow, open.state);
      if (status.status === "COMPLETED") { stopped = "The workflow is completed."; break; }
      if (status.staleGates.length) { stopped = `Gate ${status.staleGates[0]!.gate} is stale: review it (\`swstudio review\`).`; break; }
      if (status.pendingGate) { stopped = `Gate ${status.pendingGate} waits for you: \`swstudio review\`, then approve or reject.`; break; }
      if (input.until && open.state.completed_stages.includes(input.until)) { stopped = `Stage ${input.until} is done (--until).`; break; }
      if (!stage.agent || !stage.instruction) { stopped = `Stage ${stage.id} is yours: there is no agent for it.`; break; }
      if (input.maxStages !== undefined && n >= input.maxStages) { stopped = `Stopped after ${n} stage(s) (--max-stages).`; break; }
      // Budgets (P6): fresh tokens this stage used in any session so far, and this run's total.
      const used = stageTokens(ctx, open.change?.change.id ?? "product", stage.id);
      if (used >= open.config.budget.tokensPerStage) { stopped = `Stage ${stage.id} has used ${used} tokens, over budget.tokens_per_stage (${open.config.budget.tokensPerStage}). Continue it in \`swstudio work\`, or raise the budget.`; break; }
      if (runTokens >= open.config.budget.tokensPerRun) { stopped = `This run used ${runTokens} tokens, over budget.tokens_per_run (${open.config.budget.tokensPerRun}).`; break; }

      const prompt = n === 0 && resume ? ["--resume", resume.session, "-p", `The Human answers your question: ${input.answer!.trim()}\n\nContinue the stage.`] : ["-p", RUN_PROMPT(stage.id)];
      const args = [...prompt, "--output-format", "json", "--permission-mode", "acceptEdits", "--max-budget-usd", String(open.config.run.maxBudgetUsd), "--settings", JSON.stringify(sandboxSettings(open, open.config.run.allowedDomains))];
      const r = spawnSync("claude", args, { cwd: root, env: ctx.env as NodeJS.ProcessEnv, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
      let parsed: { result?: string; session_id?: string; total_cost_usd?: number; is_error?: boolean; usage?: unknown } = {};
      try {
        parsed = JSON.parse(r.stdout || "{}");
      } catch {
        parsed = { result: r.stdout };
      }
      const message = String(parsed.result ?? (r.error ? r.error.message : r.stderr ?? "")).trim();
      const after = openProject(ctx);
      const moved = after.state.current_stage !== stage.id || after.state.status !== open.state.status;
      const question = /^NEEDS_INPUT:\s*(.+)$/m.exec(message)?.[1];
      const outcome: StageRun["outcome"] =
        r.error || r.status !== 0 || parsed.is_error ? "error"
        : question && !moved ? "needs-input"
        : !moved ? "not-finished"
        : after.state.status === "WAITING_FOR_HUMAN" ? "gate"
        : after.state.status === "COMPLETED" ? "completed"
        : "advanced";
      const usage = usageOf(parsed.usage);
      const api = open.config.budget.billing === "api";
      const run: StageRun = {
        stage: stage.id,
        outcome,
        message: question ?? message.split("\n").slice(-5).join("\n"),
        sessionId: parsed.session_id ?? null,
        costUsd: api ? parsed.total_cost_usd ?? null : null,
        tokens: usage ? budgetTokens(usage) : null,
      };
      runs.push(run);
      runTokens += run.tokens ?? 0;
      const tokens = usage && { input: usage.input, output: usage.output, cache_read: usage.cacheRead, cache_write: usage.cacheWrite };
      appendHistory(root, [{ event: "AGENT_RUN", stage: stage.id, outcome, session: run.sessionId, cost_usd: parsed.total_cost_usd ?? null, tokens, ...(outcome === "needs-input" && question ? { question: question.slice(0, 500) } : {}) }], undefined, after.change?.change.id);
      if (outcome === "error") { stopped = `The run of stage ${stage.id} failed: ${run.message || `claude exited ${r.status}`}.`; break; }
      if (outcome === "needs-input") { stopped = `Stage ${stage.id} needs you: ${question}. Answer with \`swstudio run --answer "<answer>"\` (or in \`swstudio work\`).`; break; }
      if (outcome === "not-finished") { stopped = `Stage ${stage.id} did not finish. Open \`swstudio work\` to continue it with the agent.`; break; }
    }
  } finally {
    rmSync(path.join(root, RUN_FILE), { force: true });
  }
  notify(ctx.env, stopped);
  return { root, runs, stopped };
}

/** `run --desktop`: a Desktop session prefilled with the coordinator (auto mode). */
export function runDesktopSession(ctx: AppContext): WorkSession {
  return workSession(ctx, "Use skill `swstudio-run` to run this project's workflow.");
}

/** `swstudio run --stop`: stops the project's run (its `claude` sessions end with it). */
export function stopRun(ctx: AppContext): { stopped: number | null } {
  const { root } = openProject(ctx);
  const marker = runMarker(root);
  if (!marker || marker.host !== hostname()) return { stopped: null };
  try {
    process.kill(marker.pid, "SIGTERM");
  } catch {
    // already gone
  }
  rmSync(path.join(root, RUN_FILE), { force: true });
  return { stopped: marker.pid };
}

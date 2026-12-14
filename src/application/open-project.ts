import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import path from "node:path";
import type { Config } from "../core/config/index.js";
import { StudioError } from "../core/errors/index.js";
import { GRANTS_DIR } from "../core/grants/index.js";
import { acquireLock, LOCK_FILE } from "../core/lock/index.js";
import { appendHistory, type HistoryEvent } from "../core/history/index.js";
import {
  changeStateFile,
  findProjectRoot,
  listChangeIds,
  loadChangeMeta,
  loadProjectMeta,
  STATE_FILE,
  STATUS_DOCUMENT,
  STUDIO_DIR,
  type ChangeMeta,
  type ProjectMeta,
} from "../core/project/index.js";
import { resolveWorkflow } from "../core/registry/index.js";
import { loadState, readStateFile, saveState, type State } from "../core/state/index.js";
import { computeStatus, renderStatusDocument, type ProjectStatus } from "../core/status/index.js";
import { bindPathVariables, type Workflow } from "../core/workflow/schema.js";
import { loadEnvironment, type AppContext } from "./environment.js";
import { hasUncommittedChanges, mainWorktreePath } from "./git.js";

/** Project root for `ctx.cwd`, always in the main worktree (single state root). */
export function locateProjectRoot(ctx: AppContext): string {
  return findProjectRoot(mainWorktreePath(ctx.cwd, ctx.env));
}

export interface OpenProject {
  config: Config;
  root: string;
  /** For a change: the product metadata with the change's workflow binding. */
  meta: ProjectMeta;
  workflow: Workflow;
  state: State;
  /** The change this line is, or null for the product (P2c). */
  change: ChangeMeta | null;
  /** Project-relative state file of this line. */
  stateFile: string;
}

/** The change still in progress (one at a time), or null. */
export function activeChangeId(root: string): string | null {
  // A hotfix opened while a change runs pre-empts it (D-101): the newest open hotfix is active, else the oldest open change.
  const open = listChangeIds(root).filter((id) => readStateFile(root, changeStateFile(id)).status !== "COMPLETED");
  return [...open].reverse().find((id) => loadChangeMeta(root, id).change.profile === "hotfix") ?? open[0] ?? null;
}

/**
 * cwd → project root → metadata → exact workflow version → validated state. Project commands act on the
 * active change when there is one (`ctx.line` picks the product or another change), else on the product.
 */
export function openProject(ctx: AppContext): OpenProject {
  const root = locateProjectRoot(ctx);
  const product = loadProjectMeta(root);
  const { config, registry } = loadEnvironment(ctx);
  const line = ctx.line ?? activeChangeId(root) ?? "product";
  if (line === "product") {
    const workflow = resolveWorkflow(registry, product.workflow);
    return { config, root, meta: product, workflow, state: loadState(root, workflow, product), change: null, stateFile: STATE_FILE };
  }
  const change = loadChangeMeta(root, line);
  const meta = { ...product, workflow: change.workflow };
  const workflow = bindPathVariables(resolveWorkflow(registry, change.workflow), { change: change.change.id });
  const stateFile = changeStateFile(change.change.id);
  return { config, root, meta, workflow, state: loadState(root, workflow, meta, stateFile), change, stateFile };
}

export function writeStatusDocument(root: string, status: ProjectStatus): void {
  writeFileSync(path.join(root, STATUS_DOCUMENT), renderStatusDocument(status));
}

/** Persist order: state (atomic) → history (audit) → AI_STATUS.md (view). */
export function commitTransition(project: OpenProject, state: State, events: HistoryEvent[]): ProjectStatus {
  saveState(project.root, { ...state, host: hostname() }, project.stateFile);
  appendHistory(project.root, events, undefined, project.change?.change.id);
  const status = computeStatus(project.root, project.meta, project.workflow, state, project.change);
  writeStatusDocument(project.root, status);
  return status;
}

/**
 * Runs a state-changing command under `.swstudio/lock`, after the one-machine check: state last written
 * on another host while this checkout has uncommitted studio changes is a conflict, never overwritten.
 */
/** `fn` gets notices for the Human (e.g. a stale lock that was taken over). */
export function withProjectLock<T>(ctx: AppContext, command: string, fn: (root: string, notices: string[]) => T): T {
  const root = locateProjectRoot(ctx);
  const host = hostname();
  const lock = acquireLock(root, command, host);
  try {
    const writer = readStateFile(root).host;
    // shortcut: compares host names only; add a per-write revision if two machines ever share a checkout through sync tools.
    if (writer && writer !== host && hasUncommittedChanges(root, ctx.env, STUDIO_DIR)) {
      throw new StudioError("StateConflict", {
        what: `Project state was last written on ${writer}, and this checkout has uncommitted studio changes.`,
        why: "One machine drives a project at a time; continuing could overwrite the other machine's progress.",
        next: `Compare \`git diff ${STUDIO_DIR}\` with ${writer}'s work, commit or discard the local changes, then run the command again.`,
      });
    }
    const notices = lock.recovered
      ? [`Took over a stale lock left by \`swstudio ${lock.recovered.command}\` (pid ${lock.recovered.pid}, started ${lock.recovered.started_at}).`]
      : [];
    return fn(root, notices);
  } finally {
    lock.release();
  }
}

/** Runtime files and secrets that never go into git; added by `new` and `migrate`. */
/** `swstudio check` results: per machine, never committed (P5). */
export const CHECKS_DIR = `${STUDIO_DIR}/checks`;
const GITIGNORE_ENTRIES = [LOCK_FILE, `${GRANTS_DIR}/`, `${CHECKS_DIR}/`, `${STUDIO_DIR}/run.json`, ".env*", "!.env.example"];

export function ensureGitignore(root: string): void {
  const file = path.join(root, ".gitignore");
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  const lines = new Set(text.split("\n").map((l) => l.trim()));
  const missing = GITIGNORE_ENTRIES.filter((e) => !lines.has(e));
  if (missing.length) writeFileSync(file, `${text}${text && !text.endsWith("\n") ? "\n" : ""}${missing.join("\n")}\n`);
}

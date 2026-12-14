import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { BACKLOG_FILE, moveItem, parseBacklog, updateBacklog, type BacklogItem } from "../core/backlog/index.js";
import { StudioError } from "../core/errors/index.js";
import { appendHistory } from "../core/history/index.js";
import { writeFileAtomic } from "../core/fs/atomic-write.js";
import { toYaml } from "../core/fs/yaml.js";
import {
  changeFile,
  changeStateFile,
  HISTORY_FILE,
  IdSchema,
  listChangeIds,
  loadChangeMeta,
  STATUS_DOCUMENT,
  type ChangeMeta,
} from "../core/project/index.js";
import { resolveWorkflow } from "../core/registry/index.js";
import { initialState, readStateFile, type Status } from "../core/state/index.js";
import type { ProjectStatus } from "../core/status/index.js";
import { bindPathVariables } from "../core/workflow/schema.js";
import { loadEnvironment, type AppContext } from "./environment.js";
import { BRANCH_PREFIX, branchesWithPrefix, checkoutNewBranch, commitAll, hasUncommittedChanges, isGitRepo, latestTag, mergeReleaseTag, recordInGit, switchBranch } from "./git.js";
import { insideClaudeCode } from "./human-actions.js";
import { activeChangeId, commitTransition, openProject, withProjectLock, writeStatusDocument } from "./open-project.js";
import { computeStatus } from "../core/status/index.js";

export interface NewChangeInput {
  /** Empty: the top item of the backlog (D-101). */
  title: string;
  /** Defaults to `feature`. */
  profile?: string;
}

export interface NewChangeResult {
  change: ChangeMeta;
  /** Git branch the change works on, or null without git. */
  branch: string | null;
  status: ProjectStatus;
  notices: string[];
}

/** `ch-001`, `ch-002`, …: one more than any change in this checkout or on a local `swstudio/ch-…` branch. */
function nextChangeId(ids: string[]): string {
  const n = Math.max(0, ...ids.map((id) => Number(/^ch-(\d+)$/.exec(id)?.[1] ?? 0)));
  return `ch-${String(n + 1).padStart(3, "0")}`;
}

/**
 * `change new`: after the product's release gate, opens one change bound to the change workflow of its profile,
 * on branch `swstudio/<id>` from the latest release tag (P2c). One active change at a time.
 */
export function newChange(ctx: AppContext, input: NewChangeInput): NewChangeResult {
  return withProjectLock(ctx, "change new", (root, notices) => {
    // without a title, the backlog's top item starts (D-101)
    const backlog = readBacklog(root);
    const fromBacklog = !input.title.trim() ? backlog[0] : undefined;
    const title = input.title.trim() || fromBacklog?.title || "";
    if (!title) throw new StudioError("InputInvalid", { what: "A change needs a title.", why: "The title names the change in lists, branches and history, and the backlog is empty.", next: 'Run `swstudio change new "<title>"`, or add to the backlog with `swstudio change add`.' });
    input = { ...input, profile: input.profile ?? fromBacklog?.profile };
    const product = openProject({ ...ctx, line: "product" });
    const changes = product.workflow.changes;
    if (!changes) {
      throw new StudioError("InputInvalid", {
        what: `${product.workflow.id}@${product.workflow.version} has no change workflows.`,
        why: "Changes after release need the product workflow to name a change workflow per profile.",
        next: "Use a workflow that declares `changes` (software@2.0.0 or later).",
      });
    }
    if (!product.state.approved_gates.includes(changes.after_gate)) {
      throw new StudioError("TransitionInvalid", {
        what: "The product is not released yet.",
        why: `Changes start after gate \`${changes.after_gate}\` is approved; until then the product workflow itself is the work.`,
        next: "Finish the product workflow up to its release, or reopen a stage to change something before release.",
      });
    }
    const active = activeChangeId(root);
    const profile = input.profile ?? "feature";
    // A hotfix may pre-empt a running change (D-101): that change waits on its branch; one hotfix at a time.
    const preempts = active && profile === "hotfix" && loadChangeMeta(root, active).change.profile !== "hotfix" ? active : null;
    if (active && !preempts) {
      throw new StudioError("TransitionInvalid", {
        what: `Change ${active} is still in progress.`,
        why: profile === "hotfix" ? "A hotfix is already running; one at a time." : "One change runs at a time; only a hotfix may pre-empt it.",
        next: `Finish ${active} first (\`swstudio change status ${active}\`), or add this one to the backlog (\`swstudio change add\`).`,
      });
    }
    const ref = changes.profiles[profile];
    if (!ref) {
      throw new StudioError("InputInvalid", {
        what: `Unknown change profile "${profile}".`,
        why: `${product.workflow.id}@${product.workflow.version} offers: ${Object.keys(changes.profiles).join(", ")}.`,
        next: "Pass one of them with --profile.",
      });
    }
    const at = ref.lastIndexOf("@");
    const { registry } = loadEnvironment(ctx);
    const workflow = resolveWorkflow(registry, { id: ref.slice(0, at), version: ref.slice(at + 1) });
    if (workflow.kind !== "change") {
      throw new StudioError("WorkflowInvalid", {
        what: `${ref} is not a change workflow.`,
        why: "A change profile must name a workflow with `kind: change`.",
        next: "Fix `changes.profiles` in the product workflow.",
      });
    }

    const git = isGitRepo(root, ctx.env);
    const id = nextChangeId([...listChangeIds(root), ...(git ? branchesWithPrefix(root, ctx.env, `${BRANCH_PREFIX}ch-`).map((b) => b.slice(BRANCH_PREFIX.length)) : [])]);
    IdSchema.parse(id);
    let branch: string | null = null;
    let base: string | null = null;
    if (git) {
      if (hasUncommittedChanges(root, ctx.env, ".")) {
        throw new StudioError("StateConflict", {
          what: "The working tree has uncommitted changes.",
          why: "A change starts on its own branch from the last release, so nothing unrelated may be carried over.",
          next: "Commit or stash your changes, then run `swstudio change new` again.",
        });
      }
      base = latestTag(root, ctx.env, `gate/*/${changes.after_gate}-*`);
      branch = `${BRANCH_PREFIX}${id}`;
      if (!checkoutNewBranch(root, ctx.env, branch, base)) {
        throw new StudioError("StateConflict", {
          what: `Could not create branch ${branch}${base ? ` from ${base}` : ""}.`,
          why: "`git checkout -b` failed.",
          next: "Check `git status` and the branch list, then try again.",
        });
      }
      if (!base) notices.push(`No \`${changes.after_gate}\` tag found; ${branch} starts from the current commit.`);
    }

    const change: ChangeMeta = {
      schema_version: 1,
      change: { id, title, profile },
      workflow: { id: workflow.id, version: workflow.version },
      base,
      created_at: new Date().toISOString(),
    };
    const file = path.join(root, changeFile(id));
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileAtomic(file, toYaml(change));
    const bound = bindPathVariables(workflow, { change: id });
    const state = initialState(bound);
    const project = { ...product, meta: { ...product.meta, workflow: change.workflow }, workflow: bound, state, change, stateFile: changeStateFile(id) };
    const status = commitTransition(project, state, [
      { event: "CHANGE_OPENED", title, profile, workflow: `${workflow.id}@${workflow.version}`, base },
      { event: "STAGE_ENTERED", stage: state.current_stage },
    ]);
    if (preempts) {
      appendHistory(root, [{ event: "CHANGE_PAUSED", by: id }], new Date(), preempts);
      notices.push(`Change ${preempts} is paused while hotfix ${id} runs; its branch is kept. After the hotfix's release, switch back to ${BRANCH_PREFIX}${preempts}, rebase it onto the new release tag, and carry on: it is active again.`);
    }
    const files = [changeFile(id), changeStateFile(id), HISTORY_FILE, STATUS_DOCUMENT];
    if (fromBacklog) { writeBacklog(root, backlog.slice(1)); files.push(BACKLOG_FILE); }
    const committed = recordInGit(root, ctx.env, files, `swstudio: open change ${id}`);
    return { change, branch, status, notices: committed.notice ? [...notices, committed.notice] : notices };
  });
}

export interface ChangeSummary {
  id: string;
  title: string;
  profile: string;
  workflow: string;
  base: string | null;
  stage: string;
  status: Status;
  pendingGate: string | null;
  /** Open but waiting: a hotfix pre-empted it (D-101). */
  paused: boolean;
}

export interface ChangeList {
  active: string | null;
  changes: ChangeSummary[];
  /** Changes waiting, in the Human's order (D-101). */
  backlog: BacklogItem[];
}

/** `change list`: every change in this checkout, oldest first. Read-only. */
export function listChanges(ctx: AppContext): ChangeList {
  const { root } = openProject({ ...ctx, line: "product" });
  const changes = listChangeIds(root).map((id): ChangeSummary => {
    const meta = loadChangeMeta(root, id);
    const state = readStateFile(root, changeStateFile(id));
    return {
      id,
      title: meta.change.title,
      profile: meta.change.profile,
      workflow: `${meta.workflow.id}@${meta.workflow.version}`,
      base: meta.base,
      stage: state.current_stage,
      status: state.status,
      pendingGate: state.status === "WAITING_FOR_HUMAN" ? state.current_gate : null,
      paused: false,
    };
  });
  const active = activeChangeId(root);
  for (const c of changes) c.paused = c.status !== "COMPLETED" && c.id !== active;
  return { active, changes, backlog: readBacklog(root) };
}

// ---- the backlog (D-101) ----
function readBacklog(root: string): BacklogItem[] {
  const file = path.join(root, BACKLOG_FILE);
  return existsSync(file) ? parseBacklog(readFileSync(file, "utf8")) : [];
}
function writeBacklog(root: string, items: BacklogItem[]): void {
  const file = path.join(root, BACKLOG_FILE);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileAtomic(file, updateBacklog(existsSync(file) ? readFileSync(file, "utf8") : null, items));
}

/** `change add`: a proposed change at the end of the backlog. The AI may propose (e.g. at release); the Human orders and starts. */
export function addToBacklog(ctx: AppContext, item: BacklogItem): BacklogItem[] {
  const title = item.title.trim().replace(/\s+/g, " ");
  if (!title) throw new StudioError("InputInvalid", { what: "A backlog item needs a title.", why: "It names the change.", next: 'Run `swstudio change add "<title>"`.' });
  const { root } = openProject({ ...ctx, line: "product" });
  const items = [...readBacklog(root), { title, profile: item.profile || "feature", ...(item.note ? { note: item.note.trim() } : {}) }];
  writeBacklog(root, items);
  recordInGit(root, ctx.env, [BACKLOG_FILE], `swstudio: backlog add "${title}"`);   // committed, so the next change starts from a clean tree
  return items;
}

/** `change move <from> <to>`: reorders the backlog. The order is the Human's: refused inside Claude Code. */
export function moveInBacklog(ctx: AppContext, from: number, to: number): BacklogItem[] {
  if (insideClaudeCode(ctx.env)) {
    throw new StudioError("HumanOnly", { what: "`swstudio change move` needs the Human.", why: "The order of the backlog decides what is built next; that is the Human's call (D-101).", next: "Run it in your own terminal." });
  }
  const { root } = openProject({ ...ctx, line: "product" });
  const items = moveItem(readBacklog(root), from, to);
  writeBacklog(root, items);
  recordInGit(root, ctx.env, [BACKLOG_FILE], "swstudio: reorder the backlog");
  return items;
}

/**
 * `change resume [id]` (D-101): after a hotfix's release, goes back to the change it paused: switches to its branch and
 * merges the newest release tag into it, so it carries the fix. The studio's history keeps both sides' events and
 * AI_STATUS.md is written again; a conflict in anything else stops, and the Human merges by hand.
 */
export function resumeChange(ctx: AppContext, id?: string): { change: string; branch: string; merged: string; status: ProjectStatus } {
  const { root, workflow } = openProject({ ...ctx, line: "product" });
  if (!isGitRepo(root, ctx.env)) throw new StudioError("InputInvalid", { what: "There is nothing to resume without git.", why: "Paused changes wait on their own branches.", next: "Use git for the project." });
  const history = readFileSync(path.join(root, HISTORY_FILE), "utf8").split("\n").flatMap((l) => { try { return l ? [JSON.parse(l) as { event?: string; change?: string; by?: string }] : []; } catch { return []; } });
  const paused = id ?? [...history].reverse().find((e) => e.event === "CHANGE_PAUSED")?.change;
  if (!paused) throw new StudioError("InputInvalid", { what: "No paused change to resume.", why: "No hotfix paused a change in this history.", next: "Name the change: `swstudio change resume <id>`." });
  const running = activeChangeId(root);
  if (running) throw new StudioError("TransitionInvalid", { what: `Change ${running} is still running here.`, why: "Resume after the hotfix's release, when nothing runs on this branch.", next: `Finish ${running} first.` });
  if (hasUncommittedChanges(root, ctx.env, ".")) throw new StudioError("StateConflict", { what: "The working tree has uncommitted changes.", why: "Resuming switches branches and merges the release.", next: "Commit or stash them first." });
  const tag = latestTag(root, ctx.env, `gate/*/${workflow.changes?.after_gate ?? "release"}-*`);
  const branch = `${BRANCH_PREFIX}${paused}`;
  if (!tag) throw new StudioError("InputInvalid", { what: "No release tag to merge.", why: "The hotfix has not been released yet.", next: "Approve its release gate first." });
  if (!switchBranch(root, ctx.env, branch)) throw new StudioError("StateConflict", { what: `Could not switch to ${branch}.`, why: "`git switch` failed (is the branch there?).", next: "Check `git branch`." });
  const merged = mergeReleaseTag(root, ctx.env, tag, [HISTORY_FILE], [STATUS_DOCUMENT]);
  if (!merged.ok) {
    throw new StudioError("StateConflict", { what: `${tag} does not merge cleanly into ${branch}.`, why: `Conflicts in: ${merged.conflicts.join(", ")}.`, next: `You are on ${branch}: run \`git merge ${tag}\`, resolve, commit, then carry on with the change.` });
  }
  const project = openProject({ ...ctx, line: paused });
  const status = computeStatus(project.root, project.meta, project.workflow, project.state, project.change);
  writeStatusDocument(root, status);
  commitAll(root, ctx.env, `swstudio: resume ${paused} on ${tag}`, [STATUS_DOCUMENT]);
  return { change: paused, branch, merged: tag, status };
}

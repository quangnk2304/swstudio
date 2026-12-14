import { execFileSync } from "node:child_process";
import { realpathSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Branch prefix for the studio's working branches (`swstudio/product`, `swstudio/<change-id>`). */
export const BRANCH_PREFIX = "swstudio/";

type Env = Record<string, string | undefined>;

/** Runs git; null when git is missing, the directory is not a repo, or the command fails. */
function git(cwd: string, env: Env, args: string[]): string | null {
  try {
    return execFileSync("git", args, { cwd, env: env as NodeJS.ProcessEnv, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
}

/**
 * Single state root: inside a linked worktree, maps `cwd` to the same place in the main worktree,
 * so every worktree reads and writes one `.swstudio/`. Elsewhere returns `cwd` unchanged.
 */
export function mainWorktreePath(cwd: string, env: Env): string {
  const out = git(cwd, env, ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir"]);
  const [top, common] = out?.trim().split("\n") ?? [];
  if (!top || !common || path.basename(common) !== ".git") return cwd;
  const main = path.dirname(common);
  if (realpathSync(main) === realpathSync(top)) return cwd;
  return path.join(main, path.relative(realpathSync(top), realpathSync(cwd)));
}

export function isGitRepo(root: string, env: Env): boolean {
  return git(root, env, ["rev-parse", "--is-inside-work-tree"])?.trim() === "true";
}

/** Changed or untracked paths (absolute) under the repository holding `root`. */
function changedPaths(root: string, env: Env): string[] | null {
  const top = git(root, env, ["rev-parse", "--show-toplevel"])?.trim();
  const status = git(root, env, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]);
  if (!top || status === null) return null;
  const paths: string[] = [];
  const records = status.split("\0");
  for (let i = 0; i < records.length; i++) {
    const r = records[i]!;
    if (r.length < 4) continue;
    paths.push(path.join(top, r.slice(3)));
    if (r[0] === "R" || r[0] === "C") paths.push(path.join(top, records[++i]!));
  }
  return paths;
}

/** True when anything under `dir` (relative to root) has uncommitted changes. */
export function hasUncommittedChanges(root: string, env: Env, dir: string): boolean {
  const base = path.join(realpathSync(root), dir);
  return (changedPaths(root, env) ?? []).some((p) => p === base || p.startsWith(`${base}${path.sep}`));
}

export interface GitOutcome {
  commit: string | null;
  tag: string | null;
  /** Why nothing was committed or tagged, for the Human. */
  notice: string | null;
}

const none = (notice: string | null): GitOutcome => ({ commit: null, tag: null, notice });

/**
 * Git per stage (D-048): commits `paths` on the current `swstudio/…` branch and, when `gate` is given,
 * tags that commit `gate/<line>/<gate>-<n>` (`line` = branch after the prefix; `n` counts approvals).
 * Never commits to another branch, and skips with a notice when other files have changes.
 */
export function recordInGit(root: string, env: Env, paths: string[], message: string, gate?: string): GitOutcome {
  if (!isGitRepo(root, env)) return none(null);
  const branch = git(root, env, ["symbolic-ref", "--short", "-q", "HEAD"])?.trim() ?? "";
  if (!branch.startsWith(BRANCH_PREFIX)) {
    return none(`Not committed: branch "${branch || "(detached)"}" is not a ${BRANCH_PREFIX}… working branch; the studio never commits to other branches.`);
  }
  const real = realpathSync(root);
  const allowed = new Set(paths.map((p) => path.join(real, p)));
  const changed = changedPaths(root, env) ?? [];
  const unrelated = changed.filter((p) => !allowed.has(p));
  if (unrelated.length) {
    return none(`Not committed: other files have changes (${unrelated.slice(0, 3).map((p) => path.relative(real, p)).join(", ")}${unrelated.length > 3 ? ", …" : ""}). Commit or stash them, then commit the stage yourself.`);
  }
  let commit: string | null = null;
  if (changed.length) {
    const added = git(root, env, ["add", "-A", "--", ...changed]);
    if (added === null || git(root, env, ["commit", "-q", "-m", message]) === null) {
      return none("Not committed: `git commit` failed (is user.name/user.email set?). State is saved; commit it yourself.");
    }
    commit = git(root, env, ["rev-parse", "--short", "HEAD"])?.trim() ?? null;
  }
  if (!gate) return { commit, tag: null, notice: null };
  const line = branch.slice(BRANCH_PREFIX.length);
  const existing = (git(root, env, ["tag", "-l", `gate/${line}/${gate}-*`]) ?? "").split("\n").filter(Boolean).length;
  const tag = `gate/${line}/${gate}-${existing + 1}`;
  if (git(root, env, ["tag", tag]) === null) return { commit, tag: null, notice: `Not tagged: \`git tag ${tag}\` failed.` };
  return { commit, tag, notice: null };
}

/** Largest diff the gate review returns; longer ones are cut with a note. */
const MAX_REVIEW_DIFF = 200_000;

/**
 * For the gate review (P2b): the latest approval tag of `gate` on any line and `git diff` from it to the
 * working tree for `paths`. null when there is no repo or no earlier approval.
 */
export function diffSinceLastApproval(root: string, env: Env, gate: string, paths: string[]): { tag: string; diff: string } | null {
  if (!isGitRepo(root, env)) return null;
  const tag = (git(root, env, ["tag", "-l", `gate/*/${gate}-*`, "--sort=-creatordate"]) ?? "").split("\n").find(Boolean);
  if (!tag) return null;
  const diff = git(root, env, ["diff", "--no-color", tag, "--", ...paths]) ?? "";
  return { tag, diff: diff.length > MAX_REVIEW_DIFF ? `${diff.slice(0, MAX_REVIEW_DIFF)}\n… (diff cut at ${MAX_REVIEW_DIFF} characters; run \`git diff ${tag}\`)` : diff };
}

/** Newest tag matching `pattern` (e.g. `gate/*\/release-*`), or null. */
export function latestTag(root: string, env: Env, pattern: string): string | null {
  return (git(root, env, ["tag", "-l", pattern, "--sort=-creatordate"]) ?? "").split("\n").find(Boolean) ?? null;
}

/** Local branch names starting with `prefix`. */
export function branchesWithPrefix(root: string, env: Env, prefix: string): string[] {
  return (git(root, env, ["branch", "--list", `${prefix}*`, "--format=%(refname:short)"]) ?? "").split("\n").filter(Boolean);
}

/** Creates and checks out `branch` at `base` (a tag or commit; HEAD when null). False when git refuses. */
export function checkoutNewBranch(root: string, env: Env, branch: string, base: string | null): boolean {
  return git(root, env, ["checkout", "-q", "-b", branch, ...(base ? [base] : [])]) !== null;
}

/**
 * Merges `tag` into the current branch (D-101). The studio's own bookkeeping is resolved here: history lines from both
 * sides are kept (in time order) and `regenerate` lists files the caller rewrites afterwards (AI_STATUS.md). Any other
 * conflict aborts the merge and is returned for the Human to merge by hand.
 */
export function mergeReleaseTag(root: string, env: Env, tag: string, union: string[], regenerate: string[]): { ok: true } | { ok: false; conflicts: string[] } {
  if (git(root, env, ["merge", "--no-ff", "--no-commit", tag]) !== null) return { ok: true };
  const conflicts = (git(root, env, ["diff", "--name-only", "--diff-filter=U"]) ?? "").split("\n").filter(Boolean);
  const other = conflicts.filter((f) => !union.includes(f) && !regenerate.includes(f));
  if (!conflicts.length || other.length) {
    git(root, env, ["merge", "--abort"]);
    return { ok: false, conflicts: other.length ? other : ["(the merge failed)"] };
  }
  for (const f of conflicts) {
    if (union.includes(f)) {
      const lines = [...(git(root, env, ["show", `:2:${f}`]) ?? "").split("\n"), ...(git(root, env, ["show", `:3:${f}`]) ?? "").split("\n")].filter(Boolean);
      const ts = (l: string) => { try { return String((JSON.parse(l) as { ts?: unknown }).ts ?? ""); } catch { return ""; } };
      writeFileSync(path.join(root, f), `${[...new Set(lines)].sort((a, b) => ts(a).localeCompare(ts(b))).join("\n")}\n`);
    } else git(root, env, ["checkout", "--ours", "--", f]);
    git(root, env, ["add", "--", f]);
  }
  return { ok: true };
}

export function switchBranch(root: string, env: Env, branch: string): boolean {
  return git(root, env, ["switch", "-q", branch]) !== null;
}

/** Commits what is staged (a merge in progress), plus `add`: files the caller rewrote after the merge. */
export function commitAll(root: string, env: Env, message: string, add: string[] = []): boolean {
  if (add.length) git(root, env, ["add", "--", ...add]);
  return git(root, env, ["commit", "-q", "--no-edit", "-m", message]) !== null;
}

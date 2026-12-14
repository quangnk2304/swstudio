import { existsSync, readdirSync, readFileSync, rmdirSync, rmSync } from "node:fs";
import path from "node:path";
import { removeClaudeBlock, removeMcp, removeSettings } from "../core/claude/index.js";
import { StudioError } from "../core/errors/index.js";
import { writeFileAtomic } from "../core/fs/atomic-write.js";
import { STATUS_DOCUMENT, STUDIO_DIR } from "../core/project/index.js";
import { STUDIO_FILES, STUDIO_MCP, STUDIO_SETTINGS } from "./claude-assets.js";
import type { AppContext } from "./environment.js";
import { hasUncommittedChanges } from "./git.js";
import { insideClaudeCode } from "./human-actions.js";
import { locateProjectRoot } from "./open-project.js";

export interface EjectStep {
  path: string;
  action: "remove" | "update";
}

export interface EjectResult {
  root: string;
  applied: boolean;
  steps: EjectStep[];
}

type Planned = EjectStep & { content?: string };

const readJson = (file: string): Record<string, unknown> | null => {
  try {
    const value: unknown = JSON.parse(readFileSync(file, "utf8"));
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** What leaving the studio removes or rewrites. `docs/`, code and everything the project added stay. */
function plan(root: string): Planned[] {
  const steps: Planned[] = [];
  const at = (rel: string) => path.join(root, rel);
  for (const rel of [STUDIO_DIR, STATUS_DOCUMENT, ...Object.keys(STUDIO_FILES)]) if (existsSync(at(rel))) steps.push({ path: rel, action: "remove" });

  if (existsSync(at("CLAUDE.md"))) {
    const before = readFileSync(at("CLAUDE.md"), "utf8");
    const after = removeClaudeBlock(before);
    if (after !== before) steps.push(after ? { path: "CLAUDE.md", action: "update", content: after } : { path: "CLAUDE.md", action: "remove" });
  }
  const unmerge = (rel: string, remove: (existing: Record<string, unknown>) => Record<string, unknown>, empty: (v: Record<string, unknown>) => boolean) => {
    const existing = existsSync(at(rel)) ? readJson(at(rel)) : null;
    if (!existing) return; // missing, or not JSON the studio wrote: leave it alone
    const after = remove(existing);
    if (json(after) === json(existing)) return;
    steps.push(empty(after) ? { path: rel, action: "remove" } : { path: rel, action: "update", content: json(after) });
  };
  unmerge(".claude/settings.json", (e) => removeSettings(e, STUDIO_SETTINGS), (v) => Object.keys(v).length === 0);
  unmerge(".mcp.json", (e) => removeMcp(e, STUDIO_MCP), (v) => Object.keys(v).length === 1 && Object.keys(v["mcpServers"] as object).length === 0);
  return steps;
}

/**
 * `swstudio eject [--yes]` (UPGRADE_PLAN §8a, P2c): leaves the studio cleanly. Removes `.swstudio/`, `AI_STATUS.md` and the
 * studio's Claude files, skills and commands; removes the studio block, permissions, hooks and MCP servers it merged.
 * Keeps `docs/` and code. Dry run unless `apply`. The Human's decision: refused inside Claude Code.
 */
export function ejectProject(ctx: AppContext, input: { apply: boolean }): EjectResult {
  const root = locateProjectRoot(ctx);
  const steps = plan(root);
  const result = { root, applied: input.apply, steps: steps.map(({ path: p, action }) => ({ path: p, action })) };
  if (!input.apply) return result;
  if (insideClaudeCode(ctx.env)) {
    throw new StudioError("HumanOnly", {
      what: "`swstudio eject` needs the Human.",
      why: "Leaving the studio removes the project's workflow state; only the Human decides that.",
      next: "Run `swstudio eject --yes` in your own terminal.",
    });
  }
  if (hasUncommittedChanges(root, ctx.env, STUDIO_DIR)) {
    throw new StudioError("StateConflict", {
      what: `${STUDIO_DIR}/ has uncommitted changes.`,
      why: "Eject removes it; committed state can be restored from git, uncommitted state cannot.",
      next: `Commit ${STUDIO_DIR}/ first, then run \`swstudio eject --yes\` again.`,
    });
  }
  for (const step of steps) {
    const file = path.join(root, step.path);
    if (step.action === "remove") rmSync(file, { recursive: true, force: true });
    else writeFileAtomic(file, step.content!);
    // A skill's own folder goes with its SKILL.md; `.claude/` itself stays when the project still uses it.
    for (let dir = path.dirname(file); dir.startsWith(path.join(root, ".claude", "")) && readdirSync(dir).length === 0; dir = path.dirname(dir)) rmdirSync(dir);
  }
  return result;
}

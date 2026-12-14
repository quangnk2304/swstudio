import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { mergeClaudeMd, mergeMcp, mergeSettings } from "../core/claude/index.js";
import { StudioError } from "../core/errors/index.js";
import { writeFileAtomic } from "../core/fs/atomic-write.js";
import { CLAUDE_BLOCK, STUDIO_FILES, STUDIO_MCP, STUDIO_SETTINGS } from "./claude-assets.js";
import type { AppContext } from "./environment.js";
import { locateProjectRoot } from "./open-project.js";

const SETTINGS = ".claude/settings.json";
const MCP = ".mcp.json";
const CLAUDE_MD = "CLAUDE.md";
/** Never copied from a starter: the Human's own machine settings. */
const STARTER_SKIP = new Set([SETTINGS, ".claude/settings.local.json"]);

export interface ClaudeFileChange {
  path: string;
  change: "create" | "update";
}

export interface ClaudeSyncResult {
  root: string;
  applied: boolean;
  /** Files that differ from what the studio would write; empty when in sync. */
  changes: ClaudeFileChange[];
}

type Planned = { path: string; content: string } | { path: string; copyFrom: string };

function readJson(file: string): Record<string, unknown> {
  if (!existsSync(file)) return {};
  try {
    const value: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    // reported below
  }
  throw new StudioError("InputInvalid", {
    what: `${file} is not a JSON object.`,
    why: "The studio merges its Claude Code config into this file and never overwrites a file it cannot read.",
    next: "Fix the JSON (or move the file away), then run `swstudio claude sync` again.",
  });
}

const readText = (file: string) => (existsSync(file) ? readFileSync(file, "utf8") : "");
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** Regular files under `dir`, relative to `base`; symlinks are skipped so a starter cannot point outside itself. */
function filesUnder(base: string, dir: string): string[] {
  const abs = path.join(base, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs).flatMap((name) => {
    const rel = path.join(dir, name);
    const stat = lstatSync(path.join(base, rel));
    return stat.isDirectory() ? filesUnder(base, rel) : stat.isFile() ? [rel.split(path.sep).join("/")] : [];
  });
}

/** What the project's Claude config should be: studio assets merged with the existing files and, optionally, a starter's. */
function plan(root: string, from?: string): Planned[] {
  const starter = (rel: string) => (from ? path.join(from, rel) : "");
  const settings = mergeSettings(mergeSettings(readJson(path.join(root, SETTINGS)), STUDIO_SETTINGS), from ? readJson(starter(SETTINGS)) : {});
  const mcp = mergeMcp(mergeMcp(readJson(path.join(root, MCP)), STUDIO_MCP), from ? readJson(starter(MCP)) : {});
  const planned: Planned[] = [
    { path: CLAUDE_MD, content: mergeClaudeMd(readText(path.join(root, CLAUDE_MD)), CLAUDE_BLOCK, from ? readText(starter(CLAUDE_MD)) : "") },
    { path: SETTINGS, content: json(settings) },
    { path: MCP, content: json(mcp) },
    ...Object.entries(STUDIO_FILES).map(([p, content]) => ({ path: p, content })),
  ];
  if (from) {
    // A starter's own skills, commands and hook scripts are added; files the project already has are kept.
    for (const rel of filesUnder(from, ".claude")) {
      if (STARTER_SKIP.has(rel) || rel in STUDIO_FILES || existsSync(path.join(root, rel))) continue;
      planned.push({ path: rel, copyFrom: path.join(from, rel) });
    }
  }
  return planned;
}

function changeOf(root: string, p: Planned): ClaudeFileChange | null {
  const file = path.join(root, p.path);
  if (!existsSync(file)) return { path: p.path, change: "create" };
  if ("content" in p) return readFileSync(file, "utf8") === p.content ? null : { path: p.path, change: "update" };
  return null;
}

/** What `claude sync` would change in `root`, without writing. */
export function claudeLayerChanges(root: string): ClaudeFileChange[] {
  return plan(root).flatMap((p) => changeOf(root, p) ?? []);
}

/** Writes the studio's Claude layer into `root` (used by `new`, `migrate` and `claude sync`). */
export function writeClaudeLayer(root: string, from?: string): ClaudeFileChange[] {
  const planned = plan(root, from);
  const changes: ClaudeFileChange[] = [];
  for (const p of planned) {
    const change = changeOf(root, p);
    if (!change) continue;
    const file = path.join(root, p.path);
    mkdirSync(path.dirname(file), { recursive: true });
    if ("content" in p) writeFileAtomic(file, p.content);
    else copyFileSync(p.copyFrom, file);
    changes.push(change);
  }
  return changes;
}

/**
 * `swstudio claude sync [--from <starter>]`: merge the studio's Claude config (and a starter's) into the
 * project. Permission arrays are unioned, hooks appended per event, the studio block never edited by hand.
 */
export function syncClaudeConfig(ctx: AppContext, input: { from?: string; apply: boolean }): ClaudeSyncResult {
  const root = locateProjectRoot(ctx);
  const from = input.from === undefined ? undefined : path.resolve(ctx.cwd, input.from);
  if (from !== undefined && !(existsSync(from) && statSync(from).isDirectory())) {
    throw new StudioError("InputInvalid", {
      what: `Starter folder ${from} does not exist.`,
      why: "`--from` names the starter whose Claude config is merged into the project.",
      next: "Pass the starter's folder, e.g. `--from <workflow dir>/starters/flutter`.",
    });
  }
  if (input.apply) return { root, applied: true, changes: writeClaudeLayer(root, from) };
  return { root, applied: false, changes: plan(root, from).flatMap((p) => changeOf(root, p) ?? []) };
}

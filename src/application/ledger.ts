import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import type { HistoryRecord } from "../core/history/index.js";
import { addUsage, attributeUsage, budgetTokens, taskUsage, usageOf, ZERO, type LedgerRow, type StageMark, type TaskRow, type Usage, type UsageRecord } from "../core/ledger/index.js";
import { HISTORY_FILE } from "../core/project/index.js";
import type { AppContext } from "./environment.js";
import { openProject } from "./open-project.js";

/** Claude Code's folder for a project's transcripts: the absolute path with every other character turned into `-`. */
const encode = (dir: string) => dir.replace(/[^A-Za-z0-9]/g, "-");

/**
 * Transcript folders of the project: its own and those of worktrees inside it (`<root>/.claude/worktrees/…` encodes
 * as `<root>--claude-…`), so `work`, `auto`, headless and workflow agents are all counted.
 */
function transcriptDirs(root: string, env: AppContext["env"]): string[] {
  const projects = path.join(env["CLAUDE_CONFIG_DIR"] || path.join(env["HOME"] || homedir(), ".claude"), "projects");
  if (!existsSync(projects)) return [];
  const own = encode(root);
  return readdirSync(projects).filter((name) => name === own || name.startsWith(`${own}--`)).map((name) => path.join(projects, name));
}

function jsonlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? jsonlFiles(p) : e.isFile() && e.name.endsWith(".jsonl") ? [p] : [];
  });
}

/** Assistant messages with usage, once each: a transcript repeats a message per content block under one `message.id`. */
export function readUsage(root: string, env: AppContext["env"]): UsageRecord[] {
  const seen = new Set<string>();
  const records: UsageRecord[] = [];
  for (const file of transcriptDirs(root, env).flatMap(jsonlFiles)) {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (!line.includes('"usage"')) continue;
      let entry: { type?: string; timestamp?: string; sessionId?: string; gitBranch?: string; message?: { id?: string; model?: string; usage?: unknown } };
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      const usage = usageOf(entry.message?.usage);
      const id = entry.message?.id;
      if (entry.type !== "assistant" || !usage || !id || !entry.timestamp || seen.has(id)) continue;
      seen.add(id);
      records.push({ ts: entry.timestamp, session: entry.sessionId ?? path.basename(file, ".jsonl"), usage, ...(entry.gitBranch ? { branch: entry.gitBranch } : {}), ...(entry.message?.model ? { model: entry.message.model } : {}) });
    }
  }
  return records;
}

function history(root: string): HistoryRecord[] {
  const file = path.join(root, HISTORY_FILE);
  if (!existsSync(file) || !statSync(file).isFile()) return [];
  return readFileSync(file, "utf8").split("\n").flatMap((l) => {
    try {
      return l ? [JSON.parse(l) as HistoryRecord] : [];
    } catch {
      return [];
    }
  });
}

export interface CostRow extends LedgerRow {
  /** Fresh tokens: input, output and cache writes (what budgets count). */
  tokens: number;
  /** `claude -p` cost of this stage's headless runs; only with `budget.billing: api`. */
  usd: number | null;
}

export interface CostReport {
  billing: "subscription" | "api";
  rows: CostRow[];
  total: { usage: Usage; tokens: number; usd: number | null };
  budget: { tokensPerStage: number; tokensPerRun: number };
  /** Messages before the project's first stage (e.g. a session that created it). */
  unattributed: number;
  /** Fresh tokens per implementation task, from the messages sent on its branch (D-094). */
  tasks: (TaskRow & { tokens: number })[];
}

/** Tokens per stage of every line, from the transcripts and the history, for the `run` budget check. Read-only. */
export function costReport(ctx: AppContext): CostReport {
  const project = openProject({ ...ctx, line: "product" });
  const events = history(project.root);
  const marks: StageMark[] = events.flatMap((e) => (e.event === "STAGE_ENTERED" ? [{ ts: e.ts, line: e.change ?? "product", stage: e.stage }] : []));
  const records = readUsage(project.root, ctx.env);
  const { rows, unattributed } = attributeUsage(marks, records);
  const api = project.config.budget.billing === "api";
  const usdOf = (line: string, stage: string) =>
    events.reduce((sum, e) => (e.event === "AGENT_RUN" && e.stage === stage && (e.change ?? "product") === line && e.cost_usd ? sum + e.cost_usd : sum), 0);
  const costRows = rows.map((r): CostRow => ({ ...r, tokens: budgetTokens(r.usage), usd: api ? usdOf(r.line, r.stage) : null }));
  const usage = costRows.reduce((sum, r) => addUsage(sum, r.usage), ZERO);
  return {
    billing: project.config.budget.billing,
    rows: costRows,
    total: { usage, tokens: budgetTokens(usage), usd: api ? costRows.reduce((s, r) => s + (r.usd ?? 0), 0) : null },
    budget: { tokensPerStage: project.config.budget.tokensPerStage, tokensPerRun: project.config.budget.tokensPerRun },
    unattributed,
    tasks: taskUsage(records).map((r) => ({ ...r, tokens: budgetTokens(r.usage) })),
  };
}

/** The model of the latest answer in the project's own sessions (not its worktrees), for `doctor` (D-094). */
export function latestModel(root: string, env: AppContext["env"]): { model: string; at: string } | null {
  const own = transcriptDirs(root, env).filter((d) => path.basename(d) === encode(root));
  let best: { model: string; at: string } | null = null;
  for (const file of own.flatMap(jsonlFiles)) {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (!line.includes('"model"')) continue;
      try {
        const e = JSON.parse(line) as { type?: string; timestamp?: string; message?: { model?: string } };
        if (e.type === "assistant" && e.message?.model && e.timestamp && (!best || e.timestamp > best.at)) best = { model: e.message.model, at: e.timestamp };
      } catch {
        // a partial line
      }
    }
  }
  return best;
}

/** Fresh tokens a stage of a line has used so far, for the `run` budget check. */
export function stageTokens(ctx: AppContext, line: string, stage: string): number {
  return costReport(ctx).rows.find((r) => r.line === line && r.stage === stage)?.tokens ?? 0;
}

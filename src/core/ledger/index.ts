/**
 * Token ledger (UPGRADE_PLAN P6, D-072): usage per line (product or change) and stage, from the model's own usage
 * records, attributed by time to the stage that was current. Pure.
 */

export interface Usage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
}

export const ZERO: Usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

export const addUsage = (a: Usage, b: Usage): Usage => ({
  input: a.input + b.input,
  output: a.output + b.output,
  cacheRead: a.cacheRead + b.cacheRead,
  cacheWrite: a.cacheWrite + b.cacheWrite,
});

/** What budgets count: tokens the model processed fresh. Cache reads are cheap and reported apart. */
export const budgetTokens = (u: Usage): number => u.input + u.output + u.cacheWrite;

/** An Anthropic `usage` object (Claude Code transcripts, `claude -p` JSON) as a Usage. */
export function usageOf(raw: unknown): Usage | null {
  const u = raw as Record<string, unknown> | null;
  if (!u || typeof u !== "object") return null;
  const n = (k: string) => (typeof u[k] === "number" ? (u[k] as number) : 0);
  return { input: n("input_tokens"), output: n("output_tokens"), cacheRead: n("cache_read_input_tokens"), cacheWrite: n("cache_creation_input_tokens") };
}

export interface UsageRecord {
  ts: string;
  session: string;
  usage: Usage;
  /** The git branch the session worked on (Claude Code records it per message), when known. */
  branch?: string;
  /** The model that answered, when known. */
  model?: string;
}

/** When a stage became current on a line, from the `STAGE_ENTERED` history events. */
export interface StageMark {
  ts: string;
  line: string;
  stage: string;
}

export interface LedgerRow {
  line: string;
  stage: string;
  usage: Usage;
  sessions: number;
  messages: number;
}

/** Sums each record into the stage current at its time (the latest mark before it); records before any mark are left out. */
export function attributeUsage(marks: StageMark[], records: UsageRecord[]): { rows: LedgerRow[]; unattributed: number } {
  const sorted = [...marks].sort((a, b) => a.ts.localeCompare(b.ts));
  const rows = new Map<string, LedgerRow & { sessionIds: Set<string> }>();
  let unattributed = 0;
  for (const r of records) {
    let mark: StageMark | undefined;
    for (const m of sorted) {
      if (m.ts > r.ts) break;
      mark = m;
    }
    if (!mark) {
      unattributed++;
      continue;
    }
    const key = `${mark.line}\u0000${mark.stage}`;
    const row = rows.get(key) ?? { line: mark.line, stage: mark.stage, usage: ZERO, sessions: 0, messages: 0, sessionIds: new Set<string>() };
    row.usage = addUsage(row.usage, r.usage);
    row.messages++;
    row.sessionIds.add(r.session);
    row.sessions = row.sessionIds.size;
    rows.set(key, row);
  }
  return { rows: [...rows.values()].map(({ sessionIds: _ids, ...row }) => row), unattributed };
}

/** The branch an implementation task is built on (D-071): `swstudio/task-<line>-<id>`. */
export function taskOfBranch(branch: string | undefined): { line: string; task: string } | null {
  const m = branch ? /^swstudio\/task-(.+)-(T\d{3,})$/.exec(branch) : null;
  return m ? { line: m[1]!, task: m[2]! } : null;
}

export interface TaskRow {
  line: string;
  task: string;
  usage: Usage;
  sessions: number;
  messages: number;
}

/** Usage per implementation task (D-094): every message sent from the task's branch, whatever the stage. */
export function taskUsage(records: UsageRecord[]): TaskRow[] {
  const rows = new Map<string, TaskRow & { ids: Set<string> }>();
  for (const r of records) {
    const t = taskOfBranch(r.branch);
    if (!t) continue;
    const key = `${t.line}\u0000${t.task}`;
    const row = rows.get(key) ?? { ...t, usage: ZERO, sessions: 0, messages: 0, ids: new Set<string>() };
    row.usage = addUsage(row.usage, r.usage);
    row.messages++;
    row.ids.add(r.session);
    row.sessions = row.ids.size;
    rows.set(key, row);
  }
  return [...rows.values()].map(({ ids: _ids, ...row }) => row).sort((a, b) => a.line.localeCompare(b.line) || a.task.localeCompare(b.task));
}

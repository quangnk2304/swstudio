import { appendFileSync } from "node:fs";
import path from "node:path";
import { HISTORY_FILE } from "../project/index.js";

export type HistoryEvent =
  | { event: "PROJECT_CREATED"; workflow: string; project: string }
  | { event: "STAGE_ENTERED"; stage: string }
  | { event: "STAGE_COMPLETED"; stage: string }
  | { event: "GATE_PENDING"; stage: string; gate: string }
  | { event: "GATE_APPROVED"; stage: string; gate: string; note?: string }
  | { event: "GATE_REJECTED"; stage: string; gate: string; reason: string }
  | { event: "STAGE_REOPENED"; stage: string; from: string; gates: string[] }
  | { event: "GATE_REAPPROVED"; stage: string; gate: string }
  | { event: "WORKFLOW_COMPLETED" }
  | { event: "WORKFLOW_MIGRATED"; from: string; to: string; stage: string }
  | { event: "PROJECT_ADOPTED"; workflow: string; project: string; case: string }
  | { event: "STAGE_ADOPTED"; stage: string }
  | { event: "ADOPTION_FINISHED"; from: string; to: string; entry: string }
  | { event: "AGENT_RUN"; stage: string; outcome: string; session: string | null; cost_usd: number | null; tokens?: { input: number; output: number; cache_read: number; cache_write: number } | null; question?: string }
  | { event: "CHANGE_OPENED"; title: string; profile: string; workflow: string; base: string | null }
  | { event: "CHANGE_PAUSED"; by: string };

/** `change` names the change an event belongs to; product events have none (P2c). */
export type HistoryRecord = HistoryEvent & { ts: string; change?: string };

/** Appends one JSON line per event. Audit only: nothing reads history to derive state. */
export function appendHistory(root: string, events: HistoryEvent[], now: Date = new Date(), change?: string): void {
  if (events.length === 0) return;
  const ts = now.toISOString();
  const lines = events.map((e) => JSON.stringify({ ...e, ts, ...(change ? { change } : {}) } satisfies HistoryRecord)).join("\n");
  appendFileSync(path.join(root, HISTORY_FILE), `${lines}\n`);
}

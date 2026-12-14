import { z } from "zod";

/**
 * Tasks of an implementation plan (UPGRADE_PLAN P4, D-071). The plan lives in the gate-locked `tasks.md`, so
 * progress is kept apart in `tasks.yaml`: ticking boxes in `tasks.md` would make its gate stale.
 */

export interface PlannedTask {
  id: string;
  title: string;
  /** `[P]`: may run in parallel with the other `[P]` tasks next to it. */
  parallel: boolean;
  /** REQ/SEC ids the task implements. */
  refs: string[];
  /** Acceptance test case ids (`REQ-003-a`) listed under the task. */
  tests: string[];
}

const TASK_LINE = /^\s*[-*] \[[ xX]\] (T\d{3,})\b(.*)$/;
const REF = /\b(?:REQ|SEC)-\d{3,}\b/g;
const TEST_CASE = /\bTEST ((?:REQ|SEC)-\d{3,}-[a-z0-9]+)\b/g;

/** The tasks of `tasks.md`, in file order, each with the test cases written under it. */
export function parseTasks(text: string): PlannedTask[] {
  const tasks: PlannedTask[] = [];
  for (const line of text.split("\n")) {
    const m = TASK_LINE.exec(line);
    if (m) {
      const rest = m[2]!;
      const title = rest.replace(/\[P\]/, "").replace(/\[[^\]]*\]/, "").split(" — ")[0]!.trim();
      tasks.push({ id: m[1]!, title, parallel: /\[P\]/.test(rest), refs: [...new Set(rest.match(REF) ?? [])], tests: [] });
      continue;
    }
    const current = tasks.at(-1);
    if (current) for (const t of line.matchAll(TEST_CASE)) if (!current.tests.includes(t[1]!)) current.tests.push(t[1]!);
  }
  return tasks;
}

export const TASK_STATUSES = ["pending", "in-progress", "done", "blocked"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TaskStateSchema = z.strictObject({
  schema_version: z.literal(1),
  tasks: z.record(
    z.string().regex(/^T\d{3,}$/),
    z.strictObject({
      status: z.enum(TASK_STATUSES),
      /** The task's branch, merged into the integration branch when done. */
      branch: z.string().min(1).optional(),
      /** Implement-and-review rounds used. */
      rounds: z.number().int().nonnegative().optional(),
      note: z.string().optional(),
      updated_at: z.string().min(1),
    }),
  ),
});
export type TaskState = z.infer<typeof TaskStateSchema>;

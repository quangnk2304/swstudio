/**
 * Traceability (UPGRADE_PLAN P2a): every REQ/SEC id in the requirements has at least one task and one
 * acceptance test in the task list. Pure text checks on the ID formats the instructions define; no Markdown model.
 */

/** A requirement id such as `REQ-003` or `SEC-012`. */
const REQUIREMENT_ID = /\b(?:REQ|SEC)-\d{3,}\b/g;
/** A task line: `- [ ] T001 …` or `- [x] T001 …`. */
const TASK_LINE = /^\s*[-*] \[[ xX]\] (T\d{3,})\b(.*)$/;
/** An acceptance test case: `TEST REQ-003-a: …`. */
const TEST_CASE = /\bTEST ((?:REQ|SEC)-\d{3,})-[a-z0-9]+\b/g;

export interface TraceRow {
  id: string;
  tasks: string[];
  /** Test case ids, e.g. `REQ-003-a`. */
  tests: string[];
}

export interface UnknownReference {
  id: string;
  /** Task id, or the test case id, that names it. */
  in: string;
}

export interface TraceReport {
  rows: TraceRow[];
  /** Ids the task list names that the requirements do not define. */
  unknown: UnknownReference[];
  ok: boolean;
}

const ids = (text: string) => [...new Set(text.match(REQUIREMENT_ID) ?? [])];

export function traceRequirements(requirements: string, tasks: string): TraceReport {
  const rows = new Map<string, TraceRow>(ids(requirements).map((id) => [id, { id, tasks: [], tests: [] }]));
  const unknown: UnknownReference[] = [];
  const link = (id: string, where: string, add: (row: TraceRow) => void) => {
    const row = rows.get(id);
    if (row) add(row);
    else if (!unknown.some((u) => u.id === id && u.in === where)) unknown.push({ id, in: where });
  };

  for (const line of tasks.split("\n")) {
    const task = TASK_LINE.exec(line);
    if (task) {
      const taskId = task[1]!;
      for (const id of ids(task[2]!)) link(id, taskId, (r) => r.tasks.includes(taskId) || r.tasks.push(taskId));
    }
    for (const test of line.matchAll(TEST_CASE)) {
      const caseId = test[0].slice("TEST ".length);
      link(test[1]!, caseId, (r) => r.tests.includes(caseId) || r.tests.push(caseId));
    }
  }

  const list = [...rows.values()].sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
  return { rows: list, unknown, ok: unknown.length === 0 && list.every((r) => r.tasks.length > 0 && r.tests.length > 0) };
}

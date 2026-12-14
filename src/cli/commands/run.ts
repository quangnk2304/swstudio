import type { Command } from "commander";
import { listTasks, remoteSession, runDesktopSession, runHeadless, setTask, stopRun, StudioError, TASK_STATUSES, type RunResult, type TaskList, type TaskStatus } from "../../application/index.js";
import type { CliRun } from "../program.js";

function renderRun(r: RunResult): string {
  const spent = (x: RunResult["runs"][number]) => [x.tokens !== null ? `${x.tokens} tokens` : "", x.costUsd !== null ? `$${x.costUsd.toFixed(2)}` : ""].filter(Boolean).join(", ");
  const lines = r.runs.map((x) => `${x.stage}: ${x.outcome}${spent(x) ? ` (${spent(x)})` : ""}${x.sessionId ? `, session ${x.sessionId}` : ""}`);
  if (lines.length === 0) lines.push("No stage was run.");
  return `${lines.join("\n")}\n\n${r.stopped}\n`;
}

const MARK: Record<TaskStatus, string> = { done: "[x]", blocked: "[!]", "in-progress": "[~]", pending: "[ ]" };

function renderTasks(t: TaskList): string {
  const lines = t.tasks.map((x) => `${MARK[x.status]} ${x.id}${x.parallel ? " [P]" : ""} ${x.title}${x.branch ? `  (${x.branch})` : ""}${x.note ? `  — ${x.note}` : ""}`);
  return `${lines.join("\n")}\n\n${t.pending.length} of ${t.tasks.length} task(s) pending. Progress: ${t.stateFile}\n`;
}

export function registerRunCommands(program: Command, run: CliRun): void {
  program
    .command("run")
    .option("--until <stage>", "stop once this stage is done")
    .option("--max-stages <n>", "run at most this many stages")
    .option("--desktop", "open Claude Desktop with the coordinator skill instead (auto mode)")
    .option("--stop", "stop the project's running headless run")
    .option("--answer <text>", "answer the question the last run stopped on; the same agent session carries on")
    .description("Run the workflow with the agent team, headless (claude -p, sandboxed, budget-capped), stopping at every gate")
    .action((o: { until?: string; maxStages?: string; desktop?: boolean; stop?: boolean; answer?: string }) => {
      if (o.stop) {
        const r = stopRun(run.io);
        run.io.out(r.stopped ? `Stopped the run (pid ${r.stopped}).\n` : "No run is going.\n");
        return;
      }
      if (o.desktop) {
        const session = runDesktopSession(run.io);
        run.io.openUrl?.(session.desktopUrl);
        run.io.out(`Opening Claude Desktop with the coordinator. Confirm the folder, then press send.\n  ${session.desktopUrl}\n`);
        return;
      }
      const maxStages = o.maxStages === undefined ? undefined : Number(o.maxStages);
      if (maxStages !== undefined && !(Number.isInteger(maxStages) && maxStages > 0)) {
        throw new StudioError("InputInvalid", { what: "--max-stages must be a positive whole number.", why: `Got "${o.maxStages}".`, next: "Pass e.g. --max-stages 1." });
      }
      const result = runHeadless(run.io, { until: o.until, maxStages, answer: o.answer });
      run.io.out(renderRun(result));
      if (result.runs.some((x) => x.outcome === "error")) run.exitCode = 1;
    });

  const tasks = program
    .command("tasks")
    .option("--json", "print as JSON")
    .description("The plan's tasks and their progress (kept in tasks.yaml, not in the gate-locked tasks.md)")
    .action((o: { json?: boolean }) => {
      const list = listTasks(run.io);
      run.io.out(o.json ? `${JSON.stringify(list, null, 2)}\n` : renderTasks(list));
    });
  tasks
    .command("set")
    .argument("<id>", "task id, e.g. T001")
    .argument("<status>", TASK_STATUSES.join(" | "))
    .option("--branch <branch>", "the task's branch")
    .option("--rounds <n>", "implement-and-review rounds used")
    .option("--note <text>", "why it is blocked, or anything to remember")
    .description("Record a task's progress")
    .action((id: string, status: string, o: { branch?: string; rounds?: string; note?: string }) => {
      if (!(TASK_STATUSES as readonly string[]).includes(status)) {
        throw new StudioError("InputInvalid", { what: `Unknown task status "${status}".`, why: `Use one of: ${TASK_STATUSES.join(", ")}.`, next: "Pass a valid status." });
      }
      const rounds = o.rounds === undefined ? undefined : Number(o.rounds);
      run.io.out(renderTasks(setTask(run.io, id, { status: status as TaskStatus, branch: o.branch, rounds, note: o.note })));
    });

  program
    .command("remote")
    .description("Start Remote Control for this project (claude remote-control --spawn worktree), to drive it from the phone")
    .action(() => {
      const remote = remoteSession(run.io);
      if (!run.io.exec) {
        run.io.out(`Run in ${remote.root}:\n  ${remote.command} ${remote.args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(" ")}\n`);
        return;
      }
      run.exitCode = run.io.exec(remote.command, remote.args, remote.root);
    });
}

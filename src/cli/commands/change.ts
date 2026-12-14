import type { Command } from "commander";
import { addToBacklog, ejectProject, getProjectStatus, listChanges, moveInBacklog, newChange, resumeChange, type ChangeList, type EjectResult } from "../../application/index.js";
import type { CliRun } from "../program.js";
import { renderStatus } from "../render/status.js";

function renderBacklog(items: ChangeList["backlog"]): string {
  return items.length ? `Backlog (top starts next):\n${items.map((x, i) => `  ${i + 1}. [${x.profile}] ${x.title}${x.note ? ` — ${x.note}` : ""}`).join("\n")}\n` : "Backlog: empty.\n";
}

function renderChanges(list: ChangeList): string {
  const lines = list.changes.map((c) => {
    const where = c.status === "COMPLETED" ? "closed" : `${c.stage}, ${c.status}${c.pendingGate ? ` (gate ${c.pendingGate})` : ""}${c.paused ? ", paused by a hotfix" : ""}`;
    return `${c.id === list.active ? "*" : " "} ${c.id}  ${c.title}  [${c.profile}]  ${where}`;
  });
  const head = list.changes.length ? `${lines.join("\n")}\n` : 'No changes yet. Start one with `swstudio change new "<title>"` once the product is released.\n';
  return `${head}\n${renderBacklog(list.backlog)}`;
}

function renderEject(r: EjectResult): string {
  const lines = r.steps.map((s) => `${s.action === "remove" ? "remove" : "update"}  ${s.path}`);
  if (lines.length === 0) lines.push("Nothing of the studio is left in this project.");
  lines.push(
    "",
    r.applied
      ? "The studio is removed. docs/ and your code are untouched; review and commit the change."
      : "Dry run: nothing changed. docs/ and your code are kept. Run `swstudio eject --yes` to apply.",
  );
  return `${lines.join("\n")}\n`;
}

export function registerChangeCommands(program: Command, run: CliRun): void {
  const change = program.command("change").description("Changes after release: one change at a time, on its own branch");
  change
    .command("new")
    .argument("[title]", "what the change is about (default: the backlog's top item)")
    .option("--profile <profile>", "feature (default), small or hotfix; a hotfix may pre-empt a running change")
    .description("Open a change after the product's release, on branch swstudio/<id> from the last release tag")
    .action((title: string | undefined, options: { profile?: string }) => {
      const r = newChange(run.io, { title: title ?? "", profile: options.profile });
      for (const n of r.notices) run.io.err(`Notice: ${n}\n`);
      run.io.out(`Opened change ${r.change.change.id} (${r.change.workflow.id}@${r.change.workflow.version})${r.branch ? ` on ${r.branch}` : ""}.\n\n${renderStatus(r.status)}`);
    });
  change
    .command("list")
    .description("List the changes (* marks the active one) and the backlog")
    .action(() => run.io.out(renderChanges(listChanges(run.io))));
  change
    .command("resume")
    .argument("[id]", "the paused change (default: the one the last hotfix paused)")
    .description("After a hotfix's release: back to the change it paused, with the release merged in")
    .action((id?: string) => {
      const r = resumeChange(run.io, id);
      run.io.out(`On ${r.branch} with ${r.merged} merged in; ${r.change} is active again.\n\n${renderStatus(r.status)}`);
    });
  change
    .command("add")
    .argument("<title>", "the proposed change")
    .option("--profile <profile>", "feature (default), small or hotfix")
    .option("--note <text>", "why, or where it came from (post-launch review, a crash report…)")
    .description("Add a proposed change to the end of the backlog (docs/changes/backlog.md)")
    .action((title: string, o: { profile?: string; note?: string }) => run.io.out(renderBacklog(addToBacklog(run.io, { title, profile: o.profile ?? "feature", note: o.note }))));
  change
    .command("move")
    .argument("<from>", "position in the backlog (1 = top)")
    .argument("<to>", "new position")
    .description("Reorder the backlog (the Human's call)")
    .action((from: string, to: string) => run.io.out(renderBacklog(moveInBacklog(run.io, Number(from), Number(to)))));
  change
    .command("status")
    .argument("[id]", "change id (defaults to the active change)")
    .description("Status of a change")
    .action((id?: string) => run.io.out(renderStatus(getProjectStatus(id ? { ...run.io, line: id } : run.io))));

  program
    .command("eject")
    .option("--yes", "apply (default is a dry run)")
    .description("Leave the studio: remove .swstudio/, AI_STATUS.md and the studio's Claude config; keep docs/ and code")
    .action((options: { yes?: boolean }) => run.io.out(renderEject(ejectProject(run.io, { apply: Boolean(options.yes) }))));
}

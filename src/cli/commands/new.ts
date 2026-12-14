import type { Command } from "commander";
import { createProject, describeWorkflow, listAvailableWorkflows, StudioError, type WorkflowSummary } from "../../application/index.js";
import type { CliRun } from "../program.js";
import { renderDiagnostics, renderStatus } from "../render/status.js";

function collectInput(value: string, previous: Record<string, string>): Record<string, string> {
  const eq = value.indexOf("=");
  if (eq <= 0) {
    throw new StudioError("InputInvalid", {
      what: `Invalid --input "${value}".`,
      why: "Inputs must look like <id>=<value>.",
      next: 'Example: --input idea="A quiet cafe finder".',
    });
  }
  return { ...previous, [value.slice(0, eq)]: value.slice(eq + 1) };
}

function needsTerminal(what: string, flag: string): StudioError {
  return new StudioError("InputInvalid", {
    what: `Missing ${what}.`,
    why: "stdin is not interactive, so the studio cannot ask for it.",
    next: `Pass ${flag}.`,
  });
}

async function pickWorkflow(run: CliRun): Promise<WorkflowSummary> {
  const { workflows, diagnostics } = listAvailableWorkflows(run.io);
  run.io.err(renderDiagnostics(diagnostics));
  if (workflows.length === 0) {
    throw new StudioError("WorkflowNotFound", {
      what: "No valid workflows are installed.",
      why: "None of the configured workflow_roots contains a valid workflow.yaml.",
      next: "Check workflow_roots in your config and the diagnostics above.",
    });
  }
  // One installable workflow: nothing to choose (`-w` still selects deprecated versions).
  if (workflows.length === 1) return workflows[0]!;
  if (!run.io.select) throw needsTerminal("workflow", "--workflow <id@version>");
  const key = await run.io.select(
    "Select a workflow",
    workflows.map((w) => ({ name: `${w.key} — ${w.name}`, value: w.key })),
  );
  return workflows.find((w) => w.key === key)!;
}

export interface NewOptions {
  workflow?: string;
  name?: string;
  input: Record<string, string>;
}

/** `swstudio new`: asks for whatever the options leave out (when interactive), then creates the project. */
export async function runNewProject(run: CliRun, options: NewOptions): Promise<void> {
  const { io } = run;
  const workflow = options.workflow ? describeWorkflow(io, options.workflow) : await pickWorkflow(run);

  let name = options.name;
  if (!name) {
    if (!io.ask) throw needsTerminal("project name", "--name <name>");
    name = await io.ask("Project name: ");
  }

  const inputs = { ...options.input };
  for (const input of workflow.inputs) {
    if (inputs[input.id] !== undefined || !io.ask) continue;
    inputs[input.id] = await io.ask(`${input.label}${input.required ? "" : " (optional)"}: `);
  }

  const result = createProject(io, { workflow: workflow.key, name, inputs });
  io.out(`Created project at ${result.root}\n\n${renderStatus(result.status)}`);
  for (const warning of result.warnings) io.err(`Warning: ${warning}\n`);
  io.out(`\ncd "${result.root}" to continue.\n`);
}

export function registerNew(program: Command, run: CliRun): void {
  program
    .command("new")
    .description("Create a project from a workflow (asks for anything not given as an option)")
    .option("-w, --workflow <id@version>", "workflow to bind the project to")
    .option("-n, --name <name>", "project name")
    .option("-i, --input <id=value>", "bootstrap input value (repeatable)", collectInput, {})
    .action((options: NewOptions) => runNewProject(run, options));
}

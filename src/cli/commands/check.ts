import type { Command } from "commander";
import { checkArtifacts, runChecks, traceProject, type ArtifactCheckResult, type CheckReport, type TraceResult } from "../../application/index.js";
import type { CliRun } from "../program.js";

export function renderTrace(result: TraceResult): string {
  if (result.missing.length) return `Cannot trace yet: missing ${result.missing.join(", ")}.\n`;
  const lines = result.rows.map((r) => `${r.id.padEnd(8)} tasks: ${r.tasks.join(", ") || "—"}  tests: ${r.tests.join(", ") || "—"}`);
  if (lines.length === 0) lines.push(`No REQ or SEC ids found in ${result.requirementsFile}.`);
  for (const u of result.unknown) lines.push(`Unknown ${u.id} in ${u.in}: not defined in ${result.requirementsFile}.`);
  const gaps = result.rows.filter((r) => !r.tasks.length || !r.tests.length).length;
  lines.push("", result.ok ? "Trace OK: every requirement has a task and an acceptance test." : `Trace failed: ${gaps} requirement(s) without a task or test, ${result.unknown.length} unknown reference(s).`);
  return `${lines.join("\n")}\n`;
}

export function renderArtifactCheck(result: ArtifactCheckResult): string {
  const lines = result.problems.map((p) => `${p.path} (${p.stage}):\n${p.problems.map((x) => `  - ${x}`).join("\n")}`);
  lines.push(result.ok ? `Artifacts OK (${result.stages.length} stage(s) checked).` : `Artifact check failed: ${result.problems.length} file(s) with problems.`);
  return `${lines.join("\n")}\n`;
}

export function renderCheckReport(r: CheckReport): string {
  const width = Math.max(...r.results.map((x) => x.id.length));
  const lines = r.results.map((x) => `${x.id.padEnd(width)}  ${x.status.padEnd(13)}  ${x.summary}`);
  if (r.missingTools.length) lines.push("", "Missing tools:", ...r.missingTools.map((t) => `  ${t.tool}: ${t.install}`));
  lines.push("", `${r.ok ? "Checks OK" : "Checks failed"}. Full results: ${r.file}`);
  return `${lines.join("\n")}\n`;
}

export function registerCheck(program: Command, run: CliRun): void {
  const check = program
    .command("check")
    .option("--json", "print the full report as JSON")
    .option("--no-commands", "do not run the test and lint commands")
    .description("Run every deterministic check: approved test and lint commands, trace, artifacts, secrets, dependencies, contrast, token drift, translations")
    .action((options: { json?: boolean; commands: boolean }) => {
      const report = runChecks(run.io, { commands: options.commands });
      run.io.out(options.json ? `${JSON.stringify(report, null, 2)}\n` : renderCheckReport(report));
      if (!report.ok) run.exitCode = 1;
    });
  check
    .command("artifacts")
    .option("--json", "print the result as JSON")
    .description("Fail if an output breaks the workflow's content rules (Decision summary, id formats, source links)")
    .action((options: { json?: boolean }) => {
      const result = checkArtifacts(run.io);
      run.io.out(options.json ? `${JSON.stringify(result, null, 2)}\n` : renderArtifactCheck(result));
      if (!result.ok) run.exitCode = 1;
    });
  check
    .command("trace")
    .option("--json", "print the result as JSON")
    .description("Fail if a REQ or SEC id has no task or acceptance test, or a task names an unknown id")
    .action((options: { json?: boolean }) => {
      const result = traceProject(run.io);
      run.io.out(options.json ? `${JSON.stringify(result, null, 2)}\n` : renderTrace(result));
      if (!result.ok) run.exitCode = 1;
    });
}

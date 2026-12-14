import { describeAction, type Diagnostic, type ProjectStatus } from "../../application/index.js";

export function renderStatus(status: ProjectStatus): string {
  const rows: [string, string][] = [
    ["Project", `${status.project.name} (${status.project.id})`],
    ...(status.change ? ([["Change", `${status.change.id} — ${status.change.title} (${status.change.profile})`]] as [string, string][]) : []),
    ["Workflow", `${status.workflow.key} — ${status.workflow.name}${status.workflow.deprecated ? " (deprecated: still runs this project)" : ""}`],
    ["Stage", `${status.stage.id} (${status.stage.position}/${status.stage.total}) — ${status.stage.name}`],
    ["Status", status.status],
    ["Gate", status.pendingGate ?? (status.stage.gate ? `${status.stage.gate} (not pending)` : "—")],
  ];
  const missing = [...status.missingRequires.map((p) => `${p} (required input)`), ...status.missingOutputs];
  if (missing.length) rows.push(["Missing", missing.join("\n           ")]);
  if (status.artifactProblems.length) rows.push(["Problems", status.artifactProblems.map((a) => `${a.path}: ${a.problems.join("; ")}`).join("\n           ")]);
  if (status.rejection) rows.push(["Rejected", `${status.rejection.gate}: ${status.rejection.reason}`]);
  if (status.staleGates.length) rows.push(["Stale", status.staleGates.map((g) => `${g.gate}: ${g.changed.join(", ")} changed after approval`).join("\n           ")]);
  if (status.unverifiedGates.length) rows.push(["Unverified", `${status.unverifiedGates.join(", ")} (approved before artifact locking)`]);
  rows.push(["Next", describeAction(status.suggestedAction)]);
  return `${rows.map(([k, v]) => `${`${k}:`.padEnd(10)} ${v}`).join("\n")}\n`;
}

export function renderDiagnostics(diagnostics: Diagnostic[]): string {
  if (diagnostics.length === 0) return "";
  const lines = diagnostics.map((d) => `  - ${d.key ? `${d.key} ` : ""}${d.path}: ${d.problems.join("; ")}`);
  return `Warning: ${diagnostics.length} workflow problem(s) ignored:\n${lines.join("\n")}\n`;
}

import { checkStageArtifacts, type ArtifactProblems } from "../artifacts/checks.js";
import { gateIntegrity, gateOutputs, stageArtifacts, type GateIntegrity } from "../artifacts/index.js";
import { pendingGate } from "../gates/index.js";
import { STATE_FILE, workflowKey, type ChangeMeta, type ProjectMeta } from "../project/index.js";
import type { State, Status } from "../state/index.js";
import { currentStage } from "../state/transitions.js";
import { stageName, type Translations, type Workflow } from "../workflow/schema.js";

export type SuggestedAction =
  | { kind: "write-artifacts"; paths: string[] }
  | { kind: "advance" }
  | { kind: "fix-artifacts"; paths: string[] }
  | { kind: "revise"; gate: string; reason: string }
  | { kind: "approve"; gate: string; review: string[] }
  | { kind: "reapprove"; gate: string; changed: string[] }
  | { kind: "done" };

export interface StageSummary {
  id: string;
  name: string;
  /** Workflow-provided translations of name/purpose, passed through untouched. */
  i18n: Translations;
  gate: string | null;
  completed: boolean;
  /** Recorded from the adoption baseline, not worked through (P2c). */
  current: boolean;
}

export interface ProjectStatus {
  root: string;
  project: { id: string; name: string };
  /** The change this status is about, or null for the product (P2c). */
  change: ChangeMeta["change"] | null;
  workflow: { id: string; version: string; name: string; key: string; i18n: Translations; deprecated: boolean; kind: Workflow["kind"] };
  stage: { id: string; name: string; purpose: string | null; i18n: Translations; position: number; total: number; gate: string | null; requires: string[]; outputs: string[] };
  status: Status;
  pendingGate: string | null;
  missingRequires: string[];
  missingOutputs: string[];
  approvedGates: string[];
  /** Approved gates whose outputs changed after approval (they block `next`), and gates approved without hashes. */
  staleGates: GateIntegrity["stale"];
  unverifiedGates: string[];
  /** Content problems in the current stage's outputs; they block `next` and `approve` (P2b). */
  artifactProblems: ArtifactProblems[];
  /** The Human rejected the current stage's gate with this reason; the AI revises before `next` (P2b). */
  rejection: { gate: string; reason: string } | null;
  stages: StageSummary[];
  suggestedAction: SuggestedAction;
}

export function computeStatus(root: string, meta: ProjectMeta, workflow: Workflow, state: State, change: ChangeMeta | null = null): ProjectStatus {
  const stage = currentStage(workflow, state);
  const { missingRequires, missingOutputs } = state.status === "COMPLETED" ? { missingRequires: [], missingOutputs: [] } : stageArtifacts(root, stage);
  const gate = pendingGate(state);
  const missing = [...missingRequires, ...missingOutputs];
  const integrity = gateIntegrity(root, workflow, state);
  const stale = integrity.stale[0];
  const artifactProblems = state.status === "COMPLETED" ? [] : checkStageArtifacts(root, stage);
  const reason = stage.gate && state.status === "READY" ? state.rejections?.[stage.gate.id] : undefined;
  const rejection = reason !== undefined && stage.gate ? { gate: stage.gate.id, reason } : null;
  const suggestedAction: SuggestedAction = stale
    ? { kind: "reapprove", gate: stale.gate, changed: stale.changed }
    : state.status === "COMPLETED"
      ? { kind: "done" }
      : missing.length
        ? { kind: "write-artifacts", paths: missing }
        : artifactProblems.length
          ? { kind: "fix-artifacts", paths: artifactProblems.map((p) => p.path) }
          : gate
            ? { kind: "approve", gate, review: gateOutputs(workflow, stage) }
            : rejection
              ? { kind: "revise", ...rejection }
              : { kind: "advance" };
  return {
    root,
    project: meta.project,
    change: change?.change ?? null,
    workflow: { id: workflow.id, version: workflow.version, name: workflow.name, key: workflowKey(workflow), i18n: workflow.i18n ?? {}, deprecated: workflow.deprecated, kind: workflow.kind },
    stage: {
      id: stage.id,
      name: stageName(stage),
      purpose: stage.purpose ?? null,
      i18n: stage.i18n ?? {},
      position: workflow.stages.indexOf(stage) + 1,
      total: workflow.stages.length,
      gate: stage.gate?.id ?? null,
      requires: stage.requires,
      outputs: stage.outputs,
    },
    status: state.status,
    pendingGate: gate,
    missingRequires,
    missingOutputs,
    approvedGates: state.approved_gates,
    staleGates: integrity.stale,
    unverifiedGates: integrity.unverified,
    artifactProblems,
    rejection,
    stages: workflow.stages.map((s) => ({
      id: s.id,
      name: stageName(s),
      i18n: s.i18n ?? {},
      gate: s.gate?.id ?? null,
      completed: state.completed_stages.includes(s.id),
      current: s.id === stage.id && state.status !== "COMPLETED",
    })),
    suggestedAction,
  };
}

const code = (s: string) => `\`${s}\``;

/** One-line, human-readable next step shared by the CLI and AI_STATUS.md. */
export function describeAction(action: SuggestedAction): string {
  switch (action.kind) {
    case "write-artifacts":
      return `Create ${action.paths.map(code).join(", ")}, then run \`swstudio next\`.`;
    case "advance":
      return "All artifacts are present. Run `swstudio next`.";
    case "fix-artifacts":
      return `Fix the content of ${action.paths.map(code).join(", ")} (see \`swstudio check artifacts\`), then run \`swstudio next\`.`;
    case "revise":
      return `The Human rejected gate ${code(action.gate)}: "${action.reason}". Revise the stage outputs, then run \`swstudio next\`.`;
    case "approve":
      return `Review ${action.review.map(code).join(", ") || "the stage"}, then run \`swstudio approve\` to pass gate ${code(action.gate)}.`;
    case "reapprove":
      return `${action.changed.map(code).join(", ")} changed after gate ${code(action.gate)} was approved. Review the change, then run \`swstudio approve ${action.gate}\` (or restore the files).`;
    case "done":
      return "Workflow completed. Nothing left to do.";
  }
}

/** Renders AI_STATUS.md. Generated view only: it is never parsed back into state. */
export function renderStatusDocument(status: ProjectStatus): string {
  const lines = [
    `# AI Status — ${status.project.name}`,
    "",
    `> Generated by AI Software Studio from \`${STATE_FILE}\`. Do not edit: it is overwritten on every command and never read back.`,
    "",
    "| Field | Value |",
    "|-------|-------|",
    `| Project | ${status.project.name} (\`${status.project.id}\`) |`,
    ...(status.change ? [`| Change | ${status.change.title} (\`${status.change.id}\`, ${status.change.profile}) |`] : []),
    `| Workflow | ${status.workflow.name} (\`${status.workflow.key}\`)${status.workflow.deprecated ? " — deprecated (still supported)" : ""} |`,
    `| Current stage | ${status.stage.name} (\`${status.stage.id}\`) — ${status.stage.position} of ${status.stage.total} |`,
    `| Status | ${status.status} |`,
    `| Pending Human Gate | ${status.pendingGate ? code(status.pendingGate) : "—"} |`,
    "",
    "## Next action",
    "",
    describeAction(status.suggestedAction),
    "",
  ];
  if (status.missingRequires.length || status.missingOutputs.length) {
    lines.push("## Missing artifacts", "");
    for (const p of status.missingRequires) lines.push(`- ${code(p)} (required input)`);
    for (const p of status.missingOutputs) lines.push(`- ${code(p)} (stage output)`);
    lines.push("");
  }
  if (status.artifactProblems.length) {
    lines.push("## Artifact problems", "");
    for (const a of status.artifactProblems) lines.push(`- ${code(a.path)}: ${a.problems.join("; ")}`);
    lines.push("");
  }
  if (status.staleGates.length) {
    lines.push("## Stale gates", "");
    for (const g of status.staleGates) lines.push(`- ${code(g.gate)}: changed after approval: ${g.changed.map(code).join(", ")}`);
    lines.push("");
  }
  lines.push("## Stages", "");
  for (const s of status.stages) {
    const mark = s.completed ? "x" : " ";
    const approval = !s.gate || !status.approvedGates.includes(s.gate)
      ? ""
      : status.staleGates.some((g) => g.gate === s.gate)
        ? " (approved, stale)"
        : status.unverifiedGates.includes(s.gate)
          ? " (approved, unverified)"
          : " (approved)";
    const gate = s.gate ? ` — gate ${code(s.gate)}${approval}` : approval;
    lines.push(`- [${mark}] ${s.current ? `**${s.name}** ← current` : s.name}${gate}`);
  }
  return `${lines.join("\n")}\n`;
}

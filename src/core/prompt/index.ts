import { readFileSync, statSync } from "node:fs";
import { decisionSummary } from "../artifacts/checks.js";
import { gateOutputs } from "../artifacts/index.js";
import type { Instruction } from "../instructions/index.js";
import { resolveInside } from "../fs/safe-path.js";
import { AGENT_MODEL, agentName, type AgentId } from "../agents/index.js";
import { workflowKey, type ChangeMeta, type DesignProvider, type Language, type ProjectMeta } from "../project/index.js";
import type { State } from "../state/index.js";
import { stageContext, stageName, type Stage, type Workflow } from "../workflow/schema.js";

export { decisionSummary };

export interface ContextItem {
  path: string;
  /** null when the file does not exist yet. */
  content: string | null;
  /** true when `content` is only the file's `## Decision summary` section (D-064). */
  summaryOnly: boolean;
}

export interface ApprovedDecision {
  gate: string;
  stage: string;
  artifacts: string[];
}

/** The canonical AI interaction package (SPEC §42); shared by manual copy/paste and future automation. */
export interface PromptPackage {
  project: { id: string; name: string };
  /** `dir` is absolute so a local coding AI can open workflow-owned resources the rules point to. */
  workflow: { key: string; name: string; dir: string };
  stage: { id: string; name: string; purpose: string | null; position: number; total: number; gate: string | null };
  role: string;
  objective: string;
  rules: string;
  /** Language for the AI's reply and artifacts. */
  language: Language;
  /** The stage's owner and its model (UPGRADE_PLAN §5); null when the Human does the stage. */
  agent: { id: AgentId; name: string; model: string } | null;
  /** The change this stage belongs to, or null for the product (P2c). */
  change: ChangeMeta["change"] | null;
  /** Tool that draws the design and its adapter skill (null when the workflow does not declare it); null until the Human picks one (UPGRADE_PLAN §4.1). */
  designProvider: { id: DesignProvider; skill: string | null } | null;
  /** Providers the workflow declares (D-107); empty for workflows without a design. */
  designProviderChoices: string[];
  state: { currentStage: string; status: string; completedStages: string[] };
  context: ContextItem[];
  approvedDecisions: ApprovedDecision[];
  /** The Human rejected this stage's gate with this reason; the AI revises the outputs accordingly (P2b). */
  rejection: { gate: string; reason: string } | null;
  expectedOutputs: string[];
  stopConditions: string[];
}

/**
 * Context Builder: only the files the stage declares, never the whole repository. A file with a
 * `## Decision summary` contributes only that section; the AI reads the full file when it needs details.
 */
export function buildContext(root: string, stage: Stage): ContextItem[] {
  return stageContext(stage).map((p) => {
    const file = resolveInside(root, p);
    try {
      if (!statSync(file).isFile()) return { path: p, content: null, summaryOnly: false };
      const content = readFileSync(file, "utf8");
      const summary = decisionSummary(content);
      return { path: p, content: summary ?? content, summaryOnly: summary !== null };
    } catch {
      return { path: p, content: null, summaryOnly: false };
    }
  });
}

/** Approved gate identity comes from state.approved_gates; decision content lives in that stage's outputs. */
export function approvedDecisions(workflow: Workflow, state: State): ApprovedDecision[] {
  return workflow.stages.flatMap((s) =>
    s.gate && state.approved_gates.includes(s.gate.id) ? [{ gate: s.gate.id, stage: s.id, artifacts: gateOutputs(workflow, s) }] : [],
  );
}

export function buildPromptPackage(
  root: string,
  meta: ProjectMeta,
  workflow: Workflow,
  state: State,
  stage: Stage,
  instruction: Instruction,
  language: Language,
  designProvider: DesignProvider | null = null,
  change: ChangeMeta | null = null
): PromptPackage {
  const stopConditions = [
    "Create or change only the expected outputs and the files the rules above explicitly allow. Never edit `.swstudio/` or `AI_STATUS.md`.",
    "Stop once the expected outputs are written. Do not start the next stage.",
    "If information is missing, list open questions in the output instead of inventing facts.",
    "Do not run `swstudio approve`, `swstudio reject` or `swstudio reopen`; only the Human runs them.",
  ];
  if (Object.values(stage.checks ?? {}).some((c) => c.decision_lines)) {
    stopConditions.push(
      "Start each `## Decision summary` with a `**Verdict:**` line and a `**Needs you:**` list: everything the Human must decide, fix or accept at the gate (critical or high findings, risks, choices), or `none`. Keep these two labels in English; write the rest in the project language.",
    );
  }
  if (stage.gate) {
    stopConditions.push(`A Human reviews and approves gate \`${stage.gate.id}\`. Do not present your output as approved.`);
  }
  return {
    project: meta.project,
    workflow: { key: workflowKey(workflow), name: workflow.name, dir: workflow.dir },
    stage: {
      id: stage.id,
      name: stageName(stage),
      purpose: stage.purpose ?? null,
      position: workflow.stages.indexOf(stage) + 1,
      total: workflow.stages.length,
      gate: stage.gate?.id ?? null,
    },
    role: instruction.role,
    objective: instruction.objective,
    rules: instruction.body,
    language,
    agent: stage.agent ? { id: stage.agent, name: agentName(stage.agent), model: AGENT_MODEL } : null,
    change: change?.change ?? null,
    designProvider: designProvider ? { id: designProvider, skill: workflow.design_providers?.find((p) => p.id === designProvider)?.skill ?? null } : null,
    designProviderChoices: (workflow.design_providers ?? []).map((p) => p.id),
    state: { currentStage: state.current_stage, status: state.status, completedStages: state.completed_stages },
    context: buildContext(root, stage),
    approvedDecisions: approvedDecisions(workflow, state),
    rejection: stage.gate && state.rejections?.[stage.gate.id] ? { gate: stage.gate.id, reason: state.rejections[stage.gate.id]! } : null,
    expectedOutputs: stage.outputs,
    stopConditions,
  };
}

const LANGUAGE_NAMES: Record<Language, string> = { en: "English", vi: "Vietnamese" };

function fence(content: string): string {
  const longest = Math.max(2, ...[...content.matchAll(/`+/g)].map((m) => m[0].length));
  return "`".repeat(longest + 1);
}

/** Markdown serialization of a Prompt Package, ready to paste into any AI chat. */
export function renderPromptPackage(pkg: PromptPackage): string {
  const out: string[] = [
    `# ${pkg.stage.name} — ${pkg.project.name}`,
    "",
    "## Role",
    "",
    pkg.role,
    "",
    "## Objective",
    "",
    pkg.objective,
    "",
  ];
  if (pkg.rules) out.push("## Rules", "", pkg.rules, "");
  out.push(
    "## Language",
    "",
    `Reply and write every artifact in ${LANGUAGE_NAMES[pkg.language]}. Never translate file paths, commands, code, gate ids, REQ/SEC/T ids, required headings or EARS keywords (\`WHEN\`, \`WHILE\`, \`IF … THEN\`, \`WHERE\`, \`THE SYSTEM SHALL\`).`,
    "",
  );
  out.push(
    "## Project",
    "",
    `- Project: ${pkg.project.name} (\`${pkg.project.id}\`)`,
    `- Workflow: ${pkg.workflow.name} (\`${pkg.workflow.key}\`)`,
    pkg.agent
      ? `- Agent: \`${pkg.agent.id}\` (model ${pkg.agent.model}); in Claude Code, the subagent \`${pkg.agent.name}\``
      : "- Agent: none; the Human does this stage",
    ...(pkg.change ? [`- Change: ${pkg.change.title} (\`${pkg.change.id}\`, profile ${pkg.change.profile})`] : []),
    `- Workflow files: \`${pkg.workflow.dir}\` (resources the rules refer to are relative to this directory)`,
    `- Stage: ${pkg.stage.name} (\`${pkg.stage.id}\`), ${pkg.stage.position} of ${pkg.stage.total}${pkg.stage.purpose ? ` — ${pkg.stage.purpose}` : ""}`,
    ...(pkg.designProvider
      ? [
          pkg.designProvider.skill
            ? `- Design provider: \`${pkg.designProvider.id}\` (in Claude Code, its adapter skill is \`${pkg.designProvider.skill}\`)`
            : `- Design provider: \`${pkg.designProvider.id}\` (not declared by this workflow; ask the Human to pick one it supports)`,
        ]
      : pkg.designProviderChoices.length
        ? [`- Design provider: not chosen yet (the design brief proposes one; the Human confirms it with \`swstudio config set design-provider <${pkg.designProviderChoices.join("|")}> --project\`)`]
        : []),
    `- Current workflow state: \`${pkg.state.currentStage}\` is ${pkg.state.status}; completed: ${pkg.state.completedStages.map((s) => `\`${s}\``).join(", ") || "none"}`,
    "",
    "## Approved Human decisions",
    "",
  );
  if (pkg.approvedDecisions.length === 0) out.push("None yet.", "");
  else {
    for (const d of pkg.approvedDecisions) out.push(`- Gate \`${d.gate}\` (stage \`${d.stage}\`): ${d.artifacts.map((a) => `\`${a}\``).join(", ")}`);
    out.push("", "These decisions are binding. Do not reopen them.", "");
  }
  if (pkg.rejection) {
    out.push(
      "## Rejected by the Human (revise first)",
      "",
      `The Human rejected gate \`${pkg.rejection.gate}\` with this reason:`,
      "",
      ...pkg.rejection.reason.split("\n").map((l) => `> ${l}`),
      "",
      "Revise the existing outputs to address it, and say what you changed. Do not start over unless the reason asks for it.",
      "",
    );
  }
  out.push("## Context", "");
  if (pkg.context.length === 0) out.push("No project files are provided for this stage.", "");
  for (const item of pkg.context) {
    out.push(`### \`${item.path}\``, "");
    if (item.summaryOnly) out.push("_Decision summary only. Read the full file in the project when you need details._", "");
    if (item.content === null) out.push("_(file does not exist yet)_", "");
    else {
      const f = fence(item.content);
      out.push(`${f}markdown`, item.content.trimEnd(), f, "");
    }
  }
  out.push("## Expected output", "");
  out.push("Write each file below. If you cannot write files, return each file's full content in its own fenced block headed by its path:", "");
  for (const p of pkg.expectedOutputs) out.push(`- \`${p}\``);
  out.push("", "## Stop conditions", "");
  for (const c of pkg.stopConditions) out.push(`- ${c}`);
  return `${out.join("\n")}\n`;
}

import { AGENT_MODEL } from "../core/agents/index.js";
import { missingArtifacts } from "../core/artifacts/index.js";
import { StudioError } from "../core/errors/index.js";
import type { Language } from "../core/project/index.js";
import { loadInstruction } from "../core/instructions/index.js";
import { buildPromptPackage, renderPromptPackage, type PromptPackage } from "../core/prompt/index.js";
import type { Status } from "../core/state/index.js";
import { currentStage } from "../core/state/transitions.js";
import { computeStatus, describeAction } from "../core/status/index.js";
import { stageContext, stageName, type Stage, type Translations, type Workflow } from "../core/workflow/schema.js";
import type { AppContext } from "./environment.js";
import { openProject } from "./open-project.js";

export function findStage(workflow: Workflow, stageId: string | undefined, fallback: Stage): Stage {
  if (stageId === undefined) return fallback;
  const stage = workflow.stages.find((s) => s.id === stageId);
  if (stage) return stage;
  throw new StudioError("InputInvalid", {
    what: `Unknown stage "${stageId}".`,
    why: `${workflow.id}@${workflow.version} has stages: ${workflow.stages.map((s) => s.id).join(", ")}.`,
    next: "Pick one of the listed stage ids, or omit it to use the current stage.",
  });
}

export interface StagePrompt {
  package: PromptPackage;
  /** Markdown serialization of the package (what gets pasted into an AI). */
  text: string;
}

/** Builds the Prompt Package for a stage (default: the current stage). Read-only. `language` is a one-off override. */
export function buildStagePrompt(ctx: AppContext, stageId?: string, language?: Language): StagePrompt {
  const project = openProject(ctx);
  const stage = findStage(project.workflow, stageId, currentStage(project.workflow, project.state));
  const instruction = loadInstruction(project.workflow, stage);
  const lang = language ?? project.meta.language ?? project.config.language;
  const design = project.meta.design_provider ?? project.config.designProvider;
  const pkg = buildPromptPackage(project.root, project.meta, project.workflow, project.state, stage, instruction, lang, design, project.change);
  return { package: pkg, text: renderPromptPackage(pkg) };
}

export interface ArtifactPresence {
  path: string;
  present: boolean;
}

export interface StageExplanation {
  stage: { id: string; name: string; purpose: string | null; i18n: Translations; position: number; total: number };
  /** The stage's owner (UPGRADE_PLAN §5) and its model; null when the Human does the stage. */
  agent: { id: string; model: string } | null;
  isCurrent: boolean;
  currentStage: string;
  projectStatus: Status;
  inputs: ArtifactPresence[];
  outputs: ArtifactPresence[];
  gate: string | null;
  hasInstruction: boolean;
  /** Next step for this stage, as a short sentence or command. */
  suggestion: string;
}

/** Explains a stage (default: current): purpose, inputs, expected outputs, gate, suggested action. Read-only. */
export function explainStage(ctx: AppContext, stageId?: string): StageExplanation {
  const project = openProject(ctx);
  const { workflow, state, root } = project;
  const current = currentStage(workflow, state);
  const stage = findStage(workflow, stageId, current);
  const isCurrent = stage.id === current.id;

  const inputPaths = [...new Set([...stageContext(stage), ...stage.requires])];
  const missing = new Set(missingArtifacts(root, [...inputPaths, ...stage.outputs]));
  const presence = (paths: string[]) => paths.map((p) => ({ path: p, present: !missing.has(p) }));
  const outputsMissing = stage.outputs.some((p) => missing.has(p));

  const hasInstruction = stage.instruction !== undefined;
  let suggestion: string;
  if (isCurrent && state.status === "READY" && outputsMissing && hasInstruction) suggestion = "swstudio prompt --copy";
  else if (isCurrent) suggestion = describeAction(computeStatus(root, project.meta, workflow, state, project.change).suggestedAction);
  else if (hasInstruction) suggestion = `swstudio prompt ${stage.id} --copy`;
  else suggestion = `Not the current stage (current: ${current.id}). This stage has no Stage Instruction; it is done by hand.`;

  return {
    stage: {
      id: stage.id,
      name: stageName(stage),
      purpose: stage.purpose ?? null,
      i18n: stage.i18n ?? {},
      position: workflow.stages.indexOf(stage) + 1,
      total: workflow.stages.length,
    },
    agent: stage.agent ? { id: stage.agent, model: AGENT_MODEL } : null,
    isCurrent,
    currentStage: current.id,
    projectStatus: state.status,
    inputs: presence(inputPaths),
    outputs: presence(stage.outputs),
    gate: stage.gate?.id ?? null,
    hasInstruction,
    suggestion,
  };
}

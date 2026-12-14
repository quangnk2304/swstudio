import path from "node:path";
import { z } from "zod";
import { StudioError } from "../errors/index.js";
import { writeFileAtomic } from "../fs/atomic-write.js";
import { readYamlFile, toYaml } from "../fs/yaml.js";
import { IdSchema, STATE_FILE, WorkflowRefSchema, workflowKey, type ProjectMeta } from "../project/index.js";
import type { Workflow } from "../workflow/schema.js";

export const STATUSES = ["READY", "IN_PROGRESS", "WAITING_FOR_HUMAN", "BLOCKED", "COMPLETED", "FAILED"] as const;
export type Status = (typeof STATUSES)[number];

export const StateSchema = z.strictObject({
  schema_version: z.literal(1),
  workflow: WorkflowRefSchema,
  current_stage: IdSchema,
  status: z.enum(STATUSES),
  current_gate: IdSchema.nullable(),
  completed_stages: z.array(IdSchema),
  approved_gates: z.array(IdSchema),
  /** sha256 of each output of an approved gate's stage, recorded at approval (D-048). Missing for gates approved before hashing. */
  gate_hashes: z.record(IdSchema, z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/))).optional(),
  /** Reason the Human gave when rejecting a gate (P2b); fed to the AI until the gate is approved. */
  rejections: z.record(IdSchema, z.string().min(1)).optional(),
  /** Host that last wrote this state (one machine drives a project at a time). */
  host: z.string().min(1).optional(),
});
export type State = z.infer<typeof StateSchema>;

export function initialState(workflow: Workflow): State {
  return {
    schema_version: 1,
    workflow: { id: workflow.id, version: workflow.version },
    current_stage: workflow.initial_stage,
    status: "READY",
    current_gate: null,
    completed_stages: [],
    approved_gates: [],
  };
}

function hasDuplicates(values: string[]): boolean {
  return new Set(values).size !== values.length;
}

/** Semantic consistency of a schema-valid state against its bound workflow. Pure. */
export function stateProblems(state: State, workflow: Workflow, meta: ProjectMeta): string[] {
  const problems: string[] = [];
  if (workflowKey(state.workflow) !== workflowKey(meta.workflow)) {
    problems.push(
      `state is bound to ${workflowKey(state.workflow)} but project.yaml binds ${workflowKey(meta.workflow)} (restore both with \`git checkout .swstudio/\`)`,
    );
  }
  const stageIds = new Set(workflow.stages.map((s) => s.id));
  const gateIds = new Set(workflow.stages.flatMap((s) => (s.gate ? [s.gate.id] : [])));
  const current = workflow.stages.find((s) => s.id === state.current_stage);
  if (!current) problems.push(`current_stage "${state.current_stage}" is not a stage of ${workflowKey(state.workflow)}`);
  for (const id of state.completed_stages) if (!stageIds.has(id)) problems.push(`completed stage "${id}" is unknown`);
  for (const id of state.approved_gates) if (!gateIds.has(id)) problems.push(`approved gate "${id}" is unknown`);
  if (hasDuplicates(state.completed_stages)) problems.push("completed_stages contains duplicates");
  if (hasDuplicates(state.approved_gates)) problems.push("approved_gates contains duplicates");
  for (const id of Object.keys(state.gate_hashes ?? {})) {
    if (!state.approved_gates.includes(id)) problems.push(`gate_hashes has gate "${id}" that is not approved`);
  }
  for (const id of Object.keys(state.rejections ?? {})) {
    if (!gateIds.has(id)) problems.push(`rejections has unknown gate "${id}"`);
    else if (state.approved_gates.includes(id)) problems.push(`rejections has gate "${id}" that is approved`);
  }
  if (state.status === "WAITING_FOR_HUMAN") {
    if (!current?.gate || state.current_gate !== current.gate.id) {
      problems.push("status WAITING_FOR_HUMAN requires current_gate to be the current stage's gate");
    }
  } else if (state.current_gate !== null) {
    problems.push(`current_gate is set but status is ${state.status}`);
  }
  return problems;
}

function invalid(file: string, why: string): StudioError {
  return new StudioError(
    "StateInvalid",
    {
      what: `Project state ${file} is invalid.`,
      why,
      next: `Restore ${STATE_FILE} from git history. AI_STATUS.md is a generated view and cannot be used to rebuild state.`,
    },
    { path: file },
  );
}

/** Schema check only, without the bound workflow (used when migrating away from an uninstalled version). */
export function readStateFile(root: string, rel: string = STATE_FILE): State {
  const file = path.join(root, rel);
  const parsed = readYamlFile(file, StateSchema);
  if (!parsed.ok) throw invalid(file, parsed.reason);
  return parsed.value;
}

/** `rel` is the product state by default, or a change's state (P2c). */
export function loadState(root: string, workflow: Workflow, meta: ProjectMeta, rel: string = STATE_FILE): State {
  const state = readStateFile(root, rel);
  const problems = stateProblems(state, workflow, meta);
  if (problems.length) throw invalid(path.join(root, rel), problems.join("; "));
  return state;
}

export function saveState(root: string, state: State, rel: string = STATE_FILE): void {
  writeFileAtomic(path.join(root, rel), toYaml(state));
}

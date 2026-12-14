import { z } from "zod";
import { AGENT_IDS } from "../agents/index.js";
import { IdSchema, VersionSchema } from "../project/index.js";

/** Language tag such as `vi` or `pt-BR`. */
const LangSchema = z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/, "must be a language tag like vi or pt-BR");

/** Optional translations of human-readable text, keyed by language. Untranslated fields fall back to the default text. */
function translations<T extends z.ZodRawShape>(shape: T) {
  return z.record(LangSchema, z.strictObject(shape)).optional();
}

export const GateSchema = z.strictObject({
  id: IdSchema,
  /** What the Human checks before approving; shown on the gate review screen (P2b). */
  checklist: z.array(z.string().min(1)).default([]),
  i18n: z.record(LangSchema, z.strictObject({ checklist: z.array(z.string().min(1)) })).optional(),
  // V0.1: gates are always required; optional-gate semantics are undefined (DECISIONS D-006).
  required: z.literal(true).default(true),
});

/** Content rule for one stage output, checked by `check artifacts` and before `next`/`approve` (P2b). */
export const ArtifactCheckSchema = z.strictObject({
  /** The first `## ` section is `## Decision summary`, with at most this many non-empty lines. */
  summary_max_lines: z.number().int().positive().optional(),
  /** Id prefixes the file uses, always as `<PREFIX>-nnn` (e.g. `REQ`). */
  ids: z.array(z.string().regex(/^[A-Z]+$/, "must be an upper-case prefix like REQ")).default([]),
  /** Minimum number of distinct http(s) links (sources). */
  min_links: z.number().int().positive().optional(),
  /** The Decision summary has a `Verdict:` line and a `Needs you:` list (D-113), so a short review never hides a decision. */
  decision_lines: z.boolean().optional(),
});
export type ArtifactCheck = z.infer<typeof ArtifactCheckSchema>;

export const StageSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1).optional(),
  /** One-line purpose, shown by `swstudio explain` and in the Prompt Package. */
  purpose: z.string().min(1).optional(),
  /** Stage Instruction file, relative to the workflow directory (V0.2). */
  instruction: z.string().optional(),
  /** The agent that owns the stage (UPGRADE_PLAN §5); none for stages the Human does alone. */
  agent: z.enum(AGENT_IDS).optional(),
  /** Project files the Context Builder includes in the Prompt Package; defaults to `requires`. */
  context: z.array(z.string()).optional(),
  i18n: translations({ name: z.string().min(1).optional(), purpose: z.string().min(1).optional() }),
  requires: z.array(z.string()).default([]),
  outputs: z.array(z.string()).default([]),
  /** Content rules per output path. */
  checks: z.record(z.string(), ArtifactCheckSchema).optional(),
  gate: GateSchema.optional(),
  next: IdSchema.optional(),
});

export const BootstrapInputSchema = z.strictObject({
  id: IdSchema,
  label: z.string().min(1),
  required: z.boolean().default(true),
  artifact: z.string(),
  i18n: translations({ label: z.string().min(1) }),
});

// Strict objects: unknown keys (e.g. `run:` or `command:`) are rejected, so YAML cannot smuggle in executable behavior.
export const ManifestSchema = z.strictObject({
  id: IdSchema,
  name: z.string().min(1),
  version: VersionSchema,
  schema_version: z.literal(1),
  description: z.string().optional(),
  i18n: translations({ name: z.string().min(1).optional(), description: z.string().min(1).optional() }),
  /** Oldest studio that can run this workflow, e.g. `swstudio >=0.4`; an older studio reports it instead of "invalid manifest". */
  requires: z.string().regex(/^swstudio >=\d+\.\d+(\.\d+)?$/, 'must look like "swstudio >=0.4"').optional(),
  /** Design tools this workflow supports (D-107): the Human picks one per project; each has an adapter skill. */
  design_providers: z
    .array(z.strictObject({ id: IdSchema, skill: IdSchema, description: z.string().min(1) }))
    .optional(),
  /**
   * Change workflows (D-109): the folder a change's design delta lives in, mirroring the product's design folder
   * (`{change}` is bound). The local-model provider draws new and changed screens there.
   */
  design_delta: z.string().min(1).optional(),
  /** Spec files `swstudio check` reads (P5): the approved commands it runs, the design tokens it checks code against. */
  spec_files: z.strictObject({ commands: z.string().optional(), tokens: z.string().optional() }).optional(),
  /** Files `swstudio check trace` reads: requirement ids are traced to tasks and acceptance tests. Optional. */
  trace: z.strictObject({ requirements: z.string(), tasks: z.string() }).optional(),
  /** `product` workflows start projects; `change` workflows run one change after release (P2c). Only `product` workflows are offered by `new`. */
  kind: z.enum(["product", "change"]).default("product"),
  /** How changes start once the product is released (P2c): the gate that releases, and a change workflow per profile. */
  changes: z
    .strictObject({
      after_gate: IdSchema,
      profiles: z.record(IdSchema, z.string().regex(/^[a-z0-9-]+@\d+\.\d+\.\d+$/, "must be an exact id@version")),
    })
    .optional(),
  /** Superseded version: still resolves for projects bound to it, but is not offered for new projects. */
  deprecated: z.boolean().default(false),
  initial_stage: IdSchema,
  bootstrap: z.strictObject({ inputs: z.array(BootstrapInputSchema).default([]) }).default({ inputs: [] }),
  stages: z.array(StageSchema).min(1),
});

export type Manifest = z.infer<typeof ManifestSchema>;
export type Translations = Record<string, Record<string, string | undefined>>;
export type Stage = z.infer<typeof StageSchema>;
export type BootstrapInput = z.infer<typeof BootstrapInputSchema>;

/** A validated manifest plus where it was loaded from. Stages are in chain order from `initial_stage`. */
export interface Workflow extends Manifest {
  dir: string;
  manifestPath: string;
}

export function stageName(stage: Stage): string {
  return stage.name ?? stage.id;
}

export function stageContext(stage: Stage): string[] {
  return stage.context ?? stage.requires;
}

/**
 * Fills path variables such as `{change}` in every project path of the workflow. Change workflows write into
 * `docs/changes/{change}/`; the engine binds the variable when it opens a change (P2c). Pure.
 */
export function bindPathVariables(workflow: Workflow, vars: Record<string, string>): Workflow {
  const fill = (p: string) => p.replace(/\{([a-z]+)\}/g, (m, name: string) => vars[name] ?? m);
  const all = (paths: string[]) => paths.map(fill);
  return {
    ...workflow,
    trace: workflow.trace && { requirements: fill(workflow.trace.requirements), tasks: fill(workflow.trace.tasks) },
    design_delta: workflow.design_delta && fill(workflow.design_delta),
    stages: workflow.stages.map((s) => ({
      ...s,
      requires: all(s.requires),
      outputs: all(s.outputs),
      context: s.context && all(s.context),
      checks: s.checks && Object.fromEntries(Object.entries(s.checks).map(([p, rule]) => [fill(p), rule])),
    })),
  };
}

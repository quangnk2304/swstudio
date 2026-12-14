import { StudioError } from "../core/errors/index.js";
import { workflowKey } from "../core/project/index.js";
import { listWorkflows, resolveWorkflow, type Diagnostic, type Registry } from "../core/registry/index.js";
import type { Translations, Workflow } from "../core/workflow/schema.js";
import { loadEnvironment, type AppContext } from "./environment.js";

export interface WorkflowSummary {
  key: string;
  id: string;
  version: string;
  name: string;
  description: string | null;
  deprecated: boolean;
  i18n: Translations;
  inputs: { id: string; label: string; required: boolean; i18n: Translations }[];
}

export function summarizeWorkflow(workflow: Workflow): WorkflowSummary {
  return {
    key: workflowKey(workflow),
    id: workflow.id,
    version: workflow.version,
    name: workflow.name,
    description: workflow.description ?? null,
    deprecated: workflow.deprecated,
    i18n: workflow.i18n ?? {},
    inputs: workflow.bootstrap.inputs.map(({ id, label, required, i18n }) => ({ id, label, required, i18n: i18n ?? {} })),
  };
}

export interface WorkflowList {
  workflows: WorkflowSummary[];
  diagnostics: Diagnostic[];
}

/** Valid workflows offered for selection, plus diagnostics for the invalid ones. */
export function listAvailableWorkflows(ctx: AppContext): WorkflowList {
  const { registry } = loadEnvironment(ctx);
  // Deprecated versions keep serving their projects but are never offered for new ones.
  return { workflows: listWorkflows(registry).filter((w) => !w.deprecated && w.kind === "product").map(summarizeWorkflow), diagnostics: registry.diagnostics };
}

/** Accepts `id@version`, or a bare `id` when exactly one valid, non-deprecated version is installed. */
export function chooseWorkflow(registry: Registry, arg: string): Workflow {
  const at = arg.lastIndexOf("@");
  if (at > 0) return resolveWorkflow(registry, { id: arg.slice(0, at), version: arg.slice(at + 1) });
  const candidates = listWorkflows(registry).filter((w) => w.id === arg && !w.deprecated && w.kind === "product");
  if (candidates.length === 1) return candidates[0]!;
  if (candidates.length === 0) {
    // No valid version: surface WorkflowInvalid for a broken one, otherwise WorkflowNotFound.
    const invalidKey = [...registry.invalid.keys()].find((k) => k.startsWith(`${arg}@`));
    const version = invalidKey ? invalidKey.slice(arg.length + 1) : "0.0.0";
    return resolveWorkflow(registry, { id: arg, version });
  }
  throw new StudioError("InputInvalid", {
    what: `Workflow "${arg}" has several versions installed.`,
    why: `Projects bind an exact version; available: ${candidates.map(workflowKey).join(", ")}.`,
    next: `Pass --workflow ${arg}@<version>.`,
  });
}

export function describeWorkflow(ctx: AppContext, arg: string): WorkflowSummary {
  return summarizeWorkflow(chooseWorkflow(loadEnvironment(ctx).registry, arg));
}

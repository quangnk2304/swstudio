import { readFileSync } from "node:fs";
import { missingArtifacts } from "../core/artifacts/index.js";
import { StudioError } from "../core/errors/index.js";
import { resolveInside } from "../core/fs/safe-path.js";
import { traceRequirements, type TraceReport } from "../core/trace/index.js";
import type { AppContext } from "./environment.js";
import { openProject } from "./open-project.js";

export interface TraceResult extends TraceReport {
  requirementsFile: string;
  tasksFile: string;
  /** Trace files that do not exist yet; the report is then empty and not ok. */
  missing: string[];
}

/** `check trace`: REQ/SEC ids without a task or an acceptance test, from the files the workflow names. Read-only. */
export function traceProject(ctx: AppContext): TraceResult {
  const { root, workflow } = openProject(ctx);
  if (!workflow.trace) {
    throw new StudioError("InputInvalid", {
      what: `Workflow ${workflow.id}@${workflow.version} has no traceability files.`,
      why: "`check trace` reads the requirements and task files the workflow manifest names under `trace`.",
      next: "Use it on a project whose workflow declares `trace` (software@2.0.0).",
    });
  }
  const { requirements, tasks } = workflow.trace;
  const missing = missingArtifacts(root, [requirements, tasks]);
  const report = missing.length
    ? { rows: [], unknown: [], ok: false }
    : traceRequirements(readFileSync(resolveInside(root, requirements), "utf8"), readFileSync(resolveInside(root, tasks), "utf8"));
  return { ...report, requirementsFile: requirements, tasksFile: tasks, missing };
}

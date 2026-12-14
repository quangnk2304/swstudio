import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { StudioError } from "../errors/index.js";
import { resolveInside } from "../fs/safe-path.js";
import type { State } from "../state/index.js";
import type { Stage, Workflow } from "../workflow/schema.js";

/** V0.1 contract: a path is present when it is a regular file inside the project. No content checks. */
export function missingArtifacts(root: string, paths: string[]): string[] {
  return paths.filter((p) => {
    try {
      return !statSync(resolveInside(root, p)).isFile();
    } catch (error) {
      if ((error as { code?: string }).code === "UnsafePath") throw error;
      return true;
    }
  });
}

export interface StageArtifacts {
  missingRequires: string[];
  missingOutputs: string[];
}

export function stageArtifacts(root: string, stage: Stage): StageArtifacts {
  return { missingRequires: missingArtifacts(root, stage.requires), missingOutputs: missingArtifacts(root, stage.outputs) };
}

export function assertStageArtifacts(root: string, stage: Stage): void {
  const { missingRequires, missingOutputs } = stageArtifacts(root, stage);
  if (missingRequires.length === 0 && missingOutputs.length === 0) return;
  const parts = [
    missingRequires.length ? `required inputs missing: ${missingRequires.join(", ")}` : "",
    missingOutputs.length ? `outputs missing: ${missingOutputs.join(", ")}` : "",
  ].filter(Boolean);
  throw new StudioError(
    "ArtifactMissing",
    {
      what: `Stage "${stage.id}" is not complete.`,
      why: parts.join("; "),
      next: "Create the missing files (relative to the project root), then run the command again.",
    },
    { stage: stage.id, missingRequires, missingOutputs },
  );
}

/** sha256 per path; a missing file maps to "" so a later restore still counts as a change until re-approved. */
export function hashArtifacts(root: string, paths: string[]): Record<string, string> {
  return Object.fromEntries(
    paths.map((p) => {
      try {
        return [p, createHash("sha256").update(readFileSync(resolveInside(root, p))).digest("hex")];
      } catch (error) {
        if ((error as { code?: string }).code === "UnsafePath") throw error;
        return [p, ""];
      }
    }),
  );
}

/**
 * Files a gate covers (D-112): its stage's outputs and those of the ungated stages right before it, back to the
 * previous gate. The Human reviews them together, and approval locks them all.
 */
export function gateOutputs(workflow: Workflow, stage: Stage): string[] {
  const before = new Map(workflow.stages.flatMap((s) => (s.next ? [[s.next, s] as const] : [])));
  const out = [...stage.outputs];
  for (let s = before.get(stage.id); s && !s.gate; s = before.get(s.id)) out.unshift(...s.outputs);
  return [...new Set(out)];
}

export interface GateIntegrity {
  /** Approved gates whose outputs changed since approval. */
  stale: { gate: string; stage: string; changed: string[] }[];
  /** Approved gates without recorded hashes (approved before artifact locking, or after a migration). */
  unverified: string[];
}

/** Compares the files every approved gate covers with the hashes recorded at approval (D-048). */
export function gateIntegrity(root: string, workflow: Workflow, state: State): GateIntegrity {
  const result: GateIntegrity = { stale: [], unverified: [] };
  for (const stage of workflow.stages) {
    const gate = stage.gate?.id;
    if (!gate || !state.approved_gates.includes(gate)) continue;
    const recorded = state.gate_hashes?.[gate];
    if (!recorded) {
      result.unverified.push(gate);
      continue;
    }
    const covered = gateOutputs(workflow, stage);
    const now = hashArtifacts(root, covered);
    const changed = covered.filter((p) => recorded[p] !== now[p]);
    if (changed.length) result.stale.push({ gate, stage: stage.id, changed });
  }
  return result;
}

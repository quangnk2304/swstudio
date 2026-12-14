import { lstatSync, readdirSync } from "node:fs";
import path from "node:path";
import { unsafePathReason } from "../fs/safe-path.js";
import { STATUS_DOCUMENT, STUDIO_DIR } from "../project/index.js";
import type { Manifest, Stage } from "./schema.js";

export const TEMPLATE_DIR = "template";

function duplicates(values: string[]): string[] {
  return [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
}

/**
 * Follows `next` from `initial_stage`. Returns the chain, or null with problems recorded.
 * Linear only: every stage reachable exactly once, single terminal, no merges.
 */
export function stageChain(manifest: Manifest, problems: string[]): Stage[] | null {
  const byId = new Map(manifest.stages.map((s) => [s.id, s]));
  const before = problems.length;

  for (const id of duplicates(manifest.stages.map((s) => s.id))) problems.push(`duplicate stage id "${id}"`);
  for (const id of duplicates((manifest.design_providers ?? []).map((p) => p.id))) problems.push(`duplicate design provider "${id}"`);
  if (!byId.has(manifest.initial_stage)) problems.push(`initial_stage "${manifest.initial_stage}" is not a stage`);
  for (const stage of manifest.stages) {
    if (stage.next === undefined) continue;
    if (stage.next === stage.id) problems.push(`stage "${stage.id}" points next at itself`);
    else if (!byId.has(stage.next)) problems.push(`stage "${stage.id}" has invalid next "${stage.next}"`);
  }
  for (const target of duplicates(manifest.stages.flatMap((s) => (s.next ? [s.next] : [])))) {
    problems.push(`more than one stage points next at "${target}" (workflows must be linear)`);
  }
  if (problems.length > before) return null;

  const chain: Stage[] = [];
  const seen = new Set<string>();
  for (let stage = byId.get(manifest.initial_stage); stage; stage = stage.next ? byId.get(stage.next) : undefined) {
    if (seen.has(stage.id)) {
      problems.push(`cycle detected at stage "${stage.id}"`);
      return null;
    }
    seen.add(stage.id);
    chain.push(stage);
  }
  const unreachable = manifest.stages.filter((s) => !seen.has(s.id)).map((s) => s.id);
  if (unreachable.length) {
    problems.push(`unreachable stages (non-terminal stage missing next?): ${unreachable.join(", ")}`);
    return null;
  }
  return chain;
}

/** Pure manifest validation: graph, gates, artifact contracts, bootstrap. */
export function validateManifest(manifest: Manifest): string[] {
  const problems: string[] = [];
  const chain = stageChain(manifest, problems);

  const gateIds = manifest.stages.flatMap((s) => (s.gate ? [s.gate.id] : []));
  for (const id of duplicates(gateIds)) problems.push(`duplicate gate id "${id}"`);

  const checkPath = (where: string, p: string) => {
    const reason = unsafePathReason(p);
    if (reason) problems.push(`${where}: unsafe path "${p}" — ${reason}`);
  };
  for (const stage of manifest.stages) {
    for (const p of stage.requires) checkPath(`stage "${stage.id}" requires`, p);
    for (const p of stage.outputs) checkPath(`stage "${stage.id}" outputs`, p);
    for (const p of stage.context ?? []) checkPath(`stage "${stage.id}" context`, p);
    for (const p of Object.keys(stage.checks ?? {})) {
      if (!stage.outputs.includes(p)) problems.push(`stage "${stage.id}" checks "${p}", which is not one of its outputs`);
    }
    if (stage.instruction !== undefined) checkPath(`stage "${stage.id}" instruction`, stage.instruction);
  }
  for (const [key, p] of Object.entries(manifest.spec_files ?? {})) if (p) checkPath(`spec_files.${key}`, p);
  if (manifest.design_delta) checkPath("design_delta", manifest.design_delta);
  if (manifest.trace) {
    checkPath("trace.requirements", manifest.trace.requirements);
    checkPath("trace.tasks", manifest.trace.tasks);
  }
  for (const input of manifest.bootstrap.inputs) checkPath(`bootstrap input "${input.id}"`, input.artifact);

  if (manifest.changes && !gateIds.includes(manifest.changes.after_gate)) {
    problems.push(`changes.after_gate names unknown gate "${manifest.changes.after_gate}"`);
  }
  if (manifest.kind !== "product" && manifest.bootstrap.inputs.length) problems.push(`a ${manifest.kind} workflow has no bootstrap inputs`);

  const allOutputs = manifest.stages.flatMap((s) => s.outputs);
  for (const p of duplicates(allOutputs)) problems.push(`output "${p}" is declared by more than one stage`);

  for (const id of duplicates(manifest.bootstrap.inputs.map((i) => i.id))) problems.push(`duplicate bootstrap input id "${id}"`);
  const initial = manifest.stages.find((s) => s.id === manifest.initial_stage);
  for (const input of manifest.bootstrap.inputs) {
    if (initial && !initial.outputs.includes(input.artifact)) {
      problems.push(`bootstrap input "${input.id}" artifact "${input.artifact}" is not an output of initial stage "${initial.id}"`);
    }
  }

  if (chain) {
    const available = new Set<string>();
    for (const stage of chain) {
      for (const p of stage.requires) {
        if (!available.has(p)) problems.push(`stage "${stage.id}" requires "${p}", which no earlier stage outputs`);
      }
      for (const p of stage.context ?? []) {
        // Change and adopt workflows also read files they did not write: the product's living spec, the repository's scan.
        if (manifest.kind !== "product" && !p.includes("{change}")) continue;
        if (!available.has(p)) problems.push(`stage "${stage.id}" context "${p}" is not an output of an earlier stage`);
      }
      for (const p of stage.outputs) available.add(p);
    }
  }
  return problems;
}

function listFiles(dir: string, rel = ""): { files: string[]; symlinks: string[] } {
  const files: string[] = [];
  const symlinks: string[] = [];
  for (const entry of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const child = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) symlinks.push(child);
    else if (entry.isDirectory()) {
      const sub = listFiles(dir, child);
      files.push(...sub.files);
      symlinks.push(...sub.symlinks);
    } else files.push(child);
  }
  return { files, symlinks };
}

export function templateDir(workflowDir: string): string | null {
  const dir = path.join(workflowDir, TEMPLATE_DIR);
  try {
    return lstatSync(dir).isDirectory() ? dir : null;
  } catch {
    return null;
  }
}

/** Template checks: static scaffolding only, never a declared output or studio-owned file. */
export function validateTemplate(manifest: Manifest, workflowDir: string): string[] {
  const dir = templateDir(workflowDir);
  if (!dir) return [];
  const problems: string[] = [];
  const { files, symlinks } = listFiles(dir);
  for (const link of symlinks) problems.push(`template contains symlink "${link}" (not allowed)`);
  const outputs = new Set(manifest.stages.flatMap((s) => s.outputs));
  for (const file of files) {
    if (outputs.has(file)) problems.push(`template contains declared stage output "${file}"`);
    if (file === STATUS_DOCUMENT || file === STUDIO_DIR || file.startsWith(`${STUDIO_DIR}/`)) {
      problems.push(`template contains studio-owned file "${file}"`);
    }
    // A template .git (config, hooks) would run commands on the user's next git command.
    if (file === ".git" || file.startsWith(".git/")) problems.push(`template contains git metadata "${file}" (not allowed)`);
  }
  return problems;
}

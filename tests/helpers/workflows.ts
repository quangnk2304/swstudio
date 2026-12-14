import { cpSync } from "node:fs";
import path from "node:path";
import { stringify } from "yaml";
import { tempDir, writeFile } from "./tmp.js";

export const FIXTURE_WORKFLOWS = path.join(import.meta.dirname, "../fixtures/workflows");
export const REPO_WORKFLOWS = path.join(import.meta.dirname, "../../workflows");

/** A minimal valid manifest object; override fields per test. */
export function manifest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "demo",
    name: "Demo",
    version: "1.0.0",
    schema_version: 1,
    initial_stage: "one",
    stages: [
      { id: "one", outputs: ["one.md"], next: "two" },
      { id: "two", requires: ["one.md"], outputs: ["two.md"], gate: { id: "two-gate" } },
    ],
    ...overrides,
  };
}

/** Writes manifests into a fresh workflow root: { "demo/1.0.0": manifest() }. */
export function workflowRoot(manifests: Record<string, Record<string, unknown> | string>): string {
  const root = tempDir("swstudio wf ");
  for (const [dir, content] of Object.entries(manifests)) {
    writeFile(root, `${dir}/workflow.yaml`, typeof content === "string" ? content : stringify(content));
  }
  return root;
}

/** Starters are large reference material no copy-based test needs. */
export const skipStarters = (src: string) => path.basename(src) !== "starters";

/** Temp copy of a workflow root, so tests can add/remove workflows safely (DECISIONS D-015). */
export function copyRoot(source: string): string {
  const root = tempDir("swstudio wf copy ");
  cpSync(source, root, { recursive: true, filter: skipStarters });
  return root;
}

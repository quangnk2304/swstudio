import { describe, expect, it } from "vitest";
import { parseInstruction } from "../../src/core/instructions/index.js";
import { loadRegistry } from "../../src/core/registry/index.js";
import { ManifestSchema } from "../../src/core/workflow/schema.js";
import { validateManifest } from "../../src/core/workflow/validate.js";
import { writeFile } from "../helpers/tmp.js";
import { manifest, workflowRoot } from "../helpers/workflows.js";

const withInstruction = (instruction: string, extra: Record<string, unknown> = {}) =>
  manifest({
    stages: [
      { id: "one", outputs: ["one.md"], next: "two" },
      { id: "two", requires: ["one.md"], outputs: ["two.md"], instruction, ...extra },
    ],
  });

describe("Stage Instructions", () => {
  it("parses front matter and body", () => {
    const result = parseInstruction("---\nrole: Analyst\nobjective: Analyze.\n---\n\n- Rule one\n");
    expect(result).toEqual({ ok: true, value: { role: "Analyst", objective: "Analyze.", body: "- Rule one" } });
  });

  it.each([
    ["no front matter", "- just rules"],
    ["missing objective", "---\nrole: A\n---\nbody"],
    ["unknown key", "---\nrole: A\nobjective: B\nprovider: chatgpt\n---\n"],
  ])("rejects %s", (_label, text) => {
    expect(parseInstruction(text).ok).toBe(false);
  });

  it("makes a workflow invalid when an instruction is missing, unsafe or malformed", () => {
    const root = workflowRoot({
      "missing/1.0.0": { ...withInstruction("instructions/two.md"), id: "missing" },
      "unsafe/1.0.0": { ...withInstruction("../outside.md"), id: "unsafe" },
      "bad/1.0.0": { ...withInstruction("instructions/two.md"), id: "bad" },
      "good/1.0.0": { ...withInstruction("instructions/two.md"), id: "good" },
    });
    writeFile(root, "bad/1.0.0/instructions/two.md", "no front matter");
    writeFile(root, "good/1.0.0/instructions/two.md", "---\nrole: R\nobjective: O\n---\n");
    const registry = loadRegistry([root]);
    expect([...registry.entries.keys()]).toEqual(["good@1.0.0"]);
    expect(registry.invalid.get("missing@1.0.0")![0]!.problems.join()).toContain("file not found");
    expect(registry.invalid.get("unsafe@1.0.0")![0]!.problems.join()).toContain("unsafe path");
    expect(registry.invalid.get("bad@1.0.0")![0]!.problems.join()).toContain("front matter");
  });

  it("requires context paths to be outputs of earlier stages", () => {
    const parsed = ManifestSchema.parse(withInstruction("i.md", { context: ["one.md", "later.md"] }));
    expect(validateManifest(parsed).join()).toContain('context "later.md" is not an output of an earlier stage');
  });
});

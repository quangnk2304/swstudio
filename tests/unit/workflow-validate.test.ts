import { describe, expect, it } from "vitest";
import { ManifestSchema } from "../../src/core/workflow/schema.js";
import { validateManifest } from "../../src/core/workflow/validate.js";
import { manifest } from "../helpers/workflows.js";

function problems(overrides: Record<string, unknown>): string[] {
  return validateManifest(ManifestSchema.parse(manifest(overrides)));
}

const stages = (...list: Record<string, unknown>[]) => ({ stages: list });

describe("workflow schema", () => {
  it("accepts optional translations on workflow, stages and bootstrap inputs", () => {
    const parsed = ManifestSchema.parse(
      manifest({
        i18n: { vi: { name: "Thử" } },
        bootstrap: { inputs: [{ id: "idea", label: "Idea", artifact: "one.md", i18n: { vi: { label: "Ý tưởng" } } }] },
        stages: [
          { id: "one", outputs: ["one.md"], next: "two", i18n: { vi: { name: "Một" }, "pt-BR": { purpose: "Um" } } },
          { id: "two", requires: ["one.md"], outputs: ["two.md"] },
        ],
      }),
    );
    expect(parsed.stages[0]!.i18n?.["vi"]?.name).toBe("Một");
  });

  it("declares design providers with unique ids (D-107)", () => {
    const p = (id: string) => ({ id, skill: `swstudio-design-${id}`, description: "d" });
    expect(problems({ design_providers: [p("manual"), p("local-model")] })).toEqual([]);
    expect(problems({ design_providers: [p("manual"), p("manual")] })).toContain('duplicate design provider "manual"');
    expect(() => ManifestSchema.parse(manifest({ design_providers: [{ id: "Manual", skill: "x", description: "d" }] }))).toThrow();
  });

  it("accepts a minimal manifest and applies defaults", () => {
    const parsed = ManifestSchema.parse(manifest());
    expect(parsed.bootstrap.inputs).toEqual([]);
    expect(parsed.stages[1]!.gate).toEqual({ id: "two-gate", required: true, checklist: [] });
  });

  it.each([
    ["unknown key (no shell commands)", { run: "rm -rf /" }],
    ["unknown stage key", stages({ id: "one", outputs: [], command: "make" })],
    ["optional gate", stages({ id: "one", gate: { id: "g", required: false } })],
    ["range version", { version: "^1.0.0" }],
    ["schema_version 2", { schema_version: 2 }],
    ["non-kebab id", { id: "My Flow" }],
    ["no stages", { stages: [] }],
    ["bad translation language", { i18n: { Vietnamese: { name: "x" } } }],
    ["unknown translated field", stages({ id: "one", i18n: { vi: { title: "x" } } })],
  ])("rejects %s", (_label, overrides) => {
    expect(ManifestSchema.safeParse(manifest(overrides)).success).toBe(false);
  });
});

describe("workflow validation", () => {
  it("accepts a valid linear workflow", () => {
    expect(problems({})).toEqual([]);
  });

  it.each([
    ["duplicate stage", stages({ id: "one", next: "one2" }, { id: "one2" }, { id: "one" }), "duplicate stage id"],
    ["invalid initial stage", { initial_stage: "zero" }, "initial_stage"],
    ["invalid next", stages({ id: "one", next: "nowhere" }), "invalid next"],
    ["self-loop", stages({ id: "one", next: "one" }), "itself"],
    ["cycle", stages({ id: "one", next: "two" }, { id: "two", next: "three" }, { id: "three", next: "two" }), "more than one stage"],
    ["pure cycle", stages({ id: "one", next: "two" }, { id: "two", next: "one" }), "cycle"],
    ["unreachable / missing next", stages({ id: "one" }, { id: "two" }), "unreachable"],
    ["merge", stages({ id: "one", next: "three" }, { id: "two", next: "three" }, { id: "three" }), "more than one stage"],
    ["duplicate gate", stages({ id: "one", gate: { id: "g" }, next: "two" }, { id: "two", gate: { id: "g" } }), "duplicate gate"],
    ["unsafe output", stages({ id: "one", outputs: ["../x.md"] }), "unsafe path"],
    ["absolute require", stages({ id: "one", requires: ["/etc/passwd"] }), "unsafe path"],
    ["unsafe trace file", { trace: { requirements: "../req.md", tasks: "tasks.md" } }, "trace.requirements: unsafe path"],
    ["duplicate output", stages({ id: "one", outputs: ["a.md"], next: "two" }, { id: "two", outputs: ["a.md"] }), "more than one stage"],
    ["require not produced earlier", stages({ id: "one", next: "two" }, { id: "two", requires: ["later.md"] }), "no earlier stage"],
    [
      "bootstrap not an initial output",
      { bootstrap: { inputs: [{ id: "idea", label: "Idea", artifact: "two.md" }] } },
      "not an output of initial stage",
    ],
  ])("rejects %s", (_label, overrides, fragment) => {
    expect(problems(overrides).join("\n")).toContain(fragment);
  });
});

describe("path variables", async () => {
  const { bindPathVariables } = await import("../../src/core/workflow/schema.js");
  it("binds {change} in every project path", () => {
    const wf = { stages: [{ id: "a", requires: ["docs/changes/{change}/r.md"], outputs: ["docs/changes/{change}/o.md"], context: ["docs/spec/x.md"], checks: { "docs/changes/{change}/o.md": { ids: [] } } }], trace: { requirements: "docs/changes/{change}/r.md", tasks: "t.md" } };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const bound = bindPathVariables(wf as any, { change: "ch-001" });
    expect(bound.stages[0]).toMatchObject({ requires: ["docs/changes/ch-001/r.md"], outputs: ["docs/changes/ch-001/o.md"], context: ["docs/spec/x.md"], checks: { "docs/changes/ch-001/o.md": { ids: [] } } });
    expect(bound.trace).toEqual({ requirements: "docs/changes/ch-001/r.md", tasks: "t.md" });
  });
});

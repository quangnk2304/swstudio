import { cpSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { loadRegistry } from "../../src/core/registry/index.js";
import { studio, type Studio } from "../helpers/studio.js";
import { writeFile } from "../helpers/tmp.js";
import { copyRoot, FIXTURE_WORKFLOWS, REPO_WORKFLOWS } from "../helpers/workflows.js";

const state = (root: string) => parse(readFileSync(path.join(root, ".swstudio/state.yaml"), "utf8"));

/** All repo workflows plus the generic abc fixture, in one temp root (never touching the repo). */
function combinedRoot(): string {
  const root = copyRoot(REPO_WORKFLOWS);
  cpSync(path.join(FIXTURE_WORKFLOWS, "abc"), path.join(root, "abc"), { recursive: true });
  return root;
}

async function create(s: Studio, workflow: string, name: string, input: string) {
  const r = await s.run(["new", "-w", workflow, "-n", name, "-i", input]);
  expect(r.code, r.stderr).toBe(0);
  return s.project(name.toLowerCase());
}

async function walk(s: Studio, root: string, steps: { write?: string; approve?: boolean }[]) {
  for (const step of steps) {
    if (step.write) writeFile(root, step.write, "x\n");
    const r = await s.run([step.approve ? "approve" : "next"], { cwd: root });
    expect(r.code, r.stderr).toBe(0);
  }
}

describe("workflow isolation", () => {
  it("runs a new generic workflow next to the repo workflows with the same Core", async () => {
    const s = studio([combinedRoot()]);
    const abc = await create(s, "abc@1.0.0", "Abc", "brief=x");
    await walk(s, abc, [{}, { write: "out/b.md" }, { approve: true }, { write: "c.md" }]);
    expect(state(abc)).toMatchObject({ status: "COMPLETED", approved_gates: ["b-review"] });
  });

  it("removing one workflow leaves the others working and reports a typed error for its projects", async () => {
    const root = combinedRoot();
    const s = studio([root]);
    const abc = await create(s, "abc@1.0.0", "Abc", "brief=x");
    const software = await create(s, "software@2.0.0", "Soft", "idea=x");

    rmSync(path.join(root, "abc"), { recursive: true });

    expect((await s.run(["next"], { cwd: software })).code).toBe(0);
    const gone = await s.run(["status"], { cwd: abc });
    expect(gone.code).toBe(1);
    expect(gone.stderr).toContain("Error [WorkflowNotFound]");
  });

  it("a malformed manifest does not disable valid workflows", async () => {
    const root = combinedRoot();
    writeFile(root, "broken/workflow.yaml", "id: [\nthis is not yaml");
    writeFile(root, "half/workflow.yaml", "id: half\nversion: 0.1.0\nstages: nope\n");
    const registry = loadRegistry([root]);
    expect([...registry.entries.keys()].sort()).toEqual([
      "abc@1.0.0",
      "software-change@2.0.0",
      "software-hotfix@2.0.0",
      "software@2.0.0",
    ]);
    expect(registry.diagnostics).toHaveLength(2);

    const s = studio([root]);
    const r = await s.run(["new"], { answers: ["software@2.0.0", "Cafe Spot", "idea"] });
    expect(r.code, r.stderr).toBe(0);
    expect(r.stderr).toContain("2 workflow problem(s) ignored");
    expect(r.stdout).not.toContain("half@0.1.0");
  });

  it("a duplicate id@version excludes all copies of that key only", async () => {
    const root = combinedRoot();
    cpSync(path.join(root, "abc/1.0.0"), path.join(root, "abc-copy"), { recursive: true });
    const s = studio([root]);

    const dup = await s.run(["new", "-w", "abc@1.0.0", "-n", "Abc", "-i", "brief=x"]);
    expect(dup.code).toBe(1);
    expect(dup.stderr).toContain("Error [WorkflowInvalid]");
    expect(dup.stderr).toContain("abc-copy");

    await create(s, "software@2.0.0", "Soft", "idea=x");
  });
});

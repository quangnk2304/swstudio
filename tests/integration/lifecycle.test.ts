import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { studio, type Studio } from "../helpers/studio.js";
import { writeFile } from "../helpers/tmp.js";
import { copyRoot, FIXTURE_WORKFLOWS } from "../helpers/workflows.js";

async function abcProject(s: Studio = studio()): Promise<{ s: Studio; root: string; run: (argv: string[]) => ReturnType<Studio["run"]> }> {
  const created = await s.run(["new", "-w", "abc@1.0.0", "-n", "Demo", "-i", "brief=Brief"]);
  expect(created.code).toBe(0);
  const root = s.project("demo");
  return { s, root, run: (argv) => s.run(argv, { cwd: root }) };
}

const state = (root: string) => parse(readFileSync(path.join(root, ".swstudio/state.yaml"), "utf8"));
const events = (root: string) =>
  readFileSync(path.join(root, ".swstudio/history.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l).event);

describe("status / next / approve", () => {
  it("walks A → B (gate) → C to completion", async () => {
    const { root, run } = await abcProject();

    let r = await run(["status"]);
    expect(r.stdout).toContain("Stage:     a (1/3) — Stage A");
    expect(r.stdout).toContain("All artifacts are present. Run `swstudio next`.");

    r = await run(["next"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("Advanced: a → b");
    expect(r.stdout).toContain("Missing:   out/b.md");

    r = await run(["next"]);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("Error [ArtifactMissing]");
    expect(state(root).current_stage).toBe("b");

    writeFile(root, "out/b.md", "B");
    r = await run(["next"]);
    expect(r.stdout).toContain("waiting for Human approval (gate b-review)");
    expect(state(root)).toMatchObject({ current_stage: "b", status: "WAITING_FOR_HUMAN", current_gate: "b-review" });

    r = await run(["next"]);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("Error [TransitionInvalid]");

    r = await run(["approve", "wrong-gate"]);
    expect(r.stderr).toContain("Error [GateNotPending]");

    r = await run(["approve"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("Approved gate b-review.\nAdvanced: b → c");
    expect(state(root)).toMatchObject({ current_stage: "c", status: "READY", current_gate: null, approved_gates: ["b-review"] });

    r = await run(["approve"]);
    expect(r.stderr).toContain("Error [GateNotPending]");

    writeFile(root, "c.md", "C");
    r = await run(["next"]);
    expect(r.stdout).toContain("Workflow completed.");
    expect(state(root)).toMatchObject({ status: "COMPLETED", completed_stages: ["a", "b", "c"] });

    r = await run(["next"]);
    expect(r.stderr).toContain("Error [TransitionInvalid]");

    expect(events(root)).toEqual([
      "PROJECT_CREATED",
      "STAGE_ENTERED",
      "STAGE_COMPLETED",
      "STAGE_ENTERED",
      "GATE_PENDING",
      "GATE_APPROVED",
      "STAGE_COMPLETED",
      "STAGE_ENTERED",
      "STAGE_COMPLETED",
      "WORKFLOW_COMPLETED",
    ]);
    expect(readFileSync(path.join(root, "AI_STATUS.md"), "utf8")).toContain("Workflow completed.");
  });

  it("revalidates artifacts on approve", async () => {
    const { root, run } = await abcProject();
    await run(["next"]);
    writeFile(root, "out/b.md", "B");
    await run(["next"]);
    rmSync(path.join(root, "out/b.md"));
    const r = await run(["approve"]);
    expect(r.stderr).toContain("Error [ArtifactMissing]");
    expect(state(root).status).toBe("WAITING_FOR_HUMAN");
  });

  it("finds the project from a nested directory", async () => {
    const { s, root } = await abcProject();
    writeFile(root, "deep/er/x.txt", "");
    const r = await s.run(["status"], { cwd: path.join(root, "deep/er") });
    expect(r.stdout).toContain("Project:   Demo (demo)");
  });

  it("never reads AI_STATUS.md back", async () => {
    const { root, run } = await abcProject();
    writeFile(root, "AI_STATUS.md", "status: COMPLETED\ngarbage");
    const r = await run(["status"]);
    expect(r.stdout).toContain("Status:    READY");
  });

  it("reports ProjectNotFound outside a project", async () => {
    const s = studio();
    const r = await s.run(["status"]);
    expect(r.stderr).toContain("Error [ProjectNotFound]");
  });

  it.each([
    ["corrupt project.yaml", ".swstudio/project.yaml", "project: [\n", "ProjectInvalid"],
    ["corrupt state.yaml", ".swstudio/state.yaml", "status: [\n", "StateInvalid"],
  ])("reports %s", async (_label, file, content, code) => {
    const { root, run } = await abcProject();
    writeFile(root, file, content);
    for (const command of ["status", "next", "approve"]) {
      const r = await run([command]);
      expect(r.code).toBe(1);
      expect(r.stderr).toContain(`Error [${code}]`);
    }
  });

  it("reports a wrong workflow version without migrating", async () => {
    const { root, run } = await abcProject();
    const file = path.join(root, ".swstudio/project.yaml");
    writeFile(root, ".swstudio/project.yaml", readFileSync(file, "utf8").replace("version: 1.0.0", "version: 2.0.0"));
    const r = await run(["status"]);
    expect(r.stderr).toContain("Error [WorkflowVersionUnavailable]");
    expect(r.stderr).toContain("installed versions of \"abc\": 1.0.0");
  });

  it("reports a missing workflow", async () => {
    const roots = copyRoot(FIXTURE_WORKFLOWS);
    const { root, s } = await abcProject(studio([roots]));
    rmSync(path.join(roots, "abc"), { recursive: true });
    const r = await s.run(["next"], { cwd: root });
    expect(r.stderr).toContain("Error [WorkflowNotFound]");
  });
});

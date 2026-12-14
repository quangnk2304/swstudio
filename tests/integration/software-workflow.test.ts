import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { gateOutputs } from "../../src/core/artifacts/index.js";
import { loadRegistry, resolveWorkflow } from "../../src/core/registry/index.js";
import { studio } from "../helpers/studio.js";
import { validArtifact } from "../helpers/fixtures.js";
import { writeFile } from "../helpers/tmp.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

const state = (root: string) => parse(readFileSync(path.join(root, ".swstudio/state.yaml"), "utf8"));

async function cafeSpot() {
  const s = studio([REPO_WORKFLOWS]);
  const created = await s.run(["new", "-w", "software@2.0.0", "-n", "Cafe Spot", "-i", "idea=Find quiet cafes to work from"]);
  expect(created.stderr).toBe("");
  const root = s.project("cafe-spot");
  return { root, run: (argv: string[]) => s.run(argv, { cwd: root }) };
}

describe("software@2.0.0", () => {
  const workflow = resolveWorkflow(loadRegistry([REPO_WORKFLOWS]), { id: "software", version: "2.0.0" });

  it("matches the lean shape: 11 stages, 5 gates, 3 before code (D-112)", () => {
    expect(workflow.stages.map((s) => s.id)).toEqual(["idea", "brief", "requirements", "tech", "design", "plan", "build", "verify", "security", "accept", "ship"]);
    expect(workflow.stages.flatMap((s) => (s.gate ? [`${s.id}:${s.gate.id}`] : []))).toEqual([
      "brief:scope",
      "tech:spec",
      "design:design",
      "accept:accept",
      "ship:release",
    ]);
    expect(workflow.changes?.profiles).toEqual({ feature: "software-change@2.0.0", small: "software-change@2.0.0", hotfix: "software-hotfix@2.0.0" });
    const change = resolveWorkflow(loadRegistry([REPO_WORKFLOWS]), { id: "software-change", version: "2.0.0" });
    expect(change.stages.map((s) => s.id)).toEqual(["scope", "design-delta", "plan", "build", "verify", "security", "accept", "release"]);
    expect(change.stages.flatMap((s) => (s.gate ? [s.gate.id] : []))).toEqual(["change-scope", "accept", "release"]);
    // change-scope covers the scope stage before it, so the Human reviews and locks scope and design together.
    const scopeGate = change.stages.find((s) => s.gate?.id === "change-scope")!;
    expect(gateOutputs(change, scopeGate)).toEqual(["docs/changes/{change}/scope.md", "docs/changes/{change}/spec-delta/requirements.md", "docs/changes/{change}/design.md"]);
  });

  it("writes the optional idea questions as sections of idea.md", async () => {
    const s = studio([REPO_WORKFLOWS]);
    const r = await s.run([
      "new", "-w", "software@2.0.0", "-n", "Context App",
      "-i", "idea=Quiet cafes", "-i", "market=Vietnam", "-i", "constraints=Solo, weekends",
    ]);
    expect(r.code, r.stderr).toBe(0);
    expect(readFileSync(path.join(s.project("context-app"), "docs/product/idea.md"), "utf8")).toBe(
      "## Describe your software idea\n\nQuiet cafes\n\n" +
        "## Market, country or language\n\nVietnam\n\n" +
        "## Your constraints (time, budget, skills)\n\nSolo, weekends\n",
    );
  });

  it("maps the whole app first and details one milestone, keeping every feature of the idea", () => {
    const read = (f: string) => readFileSync(path.join(workflow.dir, "instructions", f), "utf8");
    const brief = read("brief.md");
    for (const phrase of ["Decided by the Human", "Needs verification", "**Milestones**", "every feature of `idea.md`", "Never drop a feature", "**Sources**"]) {
      expect(brief).toContain(phrase);
    }
    const requirements = read("requirements.md");
    for (const phrase of ["**App map** (every milestone)", "**Data**", "**M1 requirements**", "REQ-001", "SEC-001", "**Languages**", "**Measurement**"]) expect(requirements).toContain(phrase);
    const tech = read("tech.md");
    for (const phrase of ["**Architecture for the whole app**", "Mark what M1 builds now", "must not influence the choice", "STRIDE", "commands.yaml", "**Engineering rules**"]) expect(tech).toContain(phrase);
    for (const phrase of ["**Navigation of the whole app**", "**Screen list of the whole app**", "every state"]) expect(read("design.md")).toContain(phrase);
    expect(read("build.md")).toContain("Tests first");
    // The security audit is its own stage, by the read-only auditor, and the accept gate shows its report.
    expect(workflow.stages.find((s) => s.id === "security")!.agent).toBe("security-auditor");
    for (const phrase of ["semgrep", "trivy", "never by its value", "Never mark a critical or high finding as accepted"]) expect(read("security.md")).toContain(phrase);
    expect(gateOutputs(workflow, workflow.stages.find((s) => s.id === "accept")!)).toEqual(["docs/execution/tasks.md", "docs/execution/build-report.md", "docs/execution/validation-report.md", "docs/execution/security-report.md", "docs/execution/acceptance.md"]);
  });

  it("has a Stage Instruction for every stage after idea, each with a Decision summary, and the living spec in docs/spec/", () => {
    expect(workflow.stages.filter((s) => s.instruction === undefined).map((s) => s.id)).toEqual(["idea"]);
    const read = (f: string) => readFileSync(path.join(workflow.dir, "instructions", f), "utf8");
    for (const s of workflow.stages.filter((x) => x.instruction)) expect(read(s.instruction!.replace("instructions/", "")), s.id).toContain("Decision summary");
    for (const id of ["requirements", "tech", "design"]) expect(workflow.stages.find((s) => s.id === id)!.outputs.every((o) => o.startsWith("docs/spec/")), id).toBe(true);
    expect(workflow.bootstrap.inputs.map((i) => i.id)).toEqual(["idea", "decided", "target-users", "market", "constraints"]);
  });

  it("offers only 2.0.0 for new projects", async () => {
    const s = studio([REPO_WORKFLOWS]);
    // Only 2.0.0 is offered, so `new` skips the picker.
    const listed = await s.run(["new"], { answers: ["Picked", "idea"] });
    expect(listed.code, listed.stderr).toBe(0);
    expect(readFileSync(path.join(s.project("picked"), ".swstudio/project.yaml"), "utf8")).toContain("version: 2.0.0");
    await s.run(["new", "-w", "software", "-n", "Bare", "-i", "idea=x"]);
    expect(readFileSync(path.join(s.project("bare"), ".swstudio/project.yaml"), "utf8")).toContain("version: 2.0.0");

  });

  it("assumes no platform, technology, backend, design provider or AI provider", () => {
    // The design providers it offers are choices without a default (D-107); outside that list, no tool is named.
    expect(workflow.design_providers?.map((p) => p.id)).toEqual(["claude-design", "stitch", "local-model", "manual"]);
    const manifest = readFileSync(path.join(workflow.dir, "workflow.yaml"), "utf8")
      .replace(/\n(?:# Design tools[^\n]*\n)?design_providers:\n(?: {2}[^\n]*\n)*/, "\n")
      .toLowerCase();
    expect(manifest).not.toMatch(/design_provider/);
    for (const word of ["ios", "android", "swiftui", "flutter", "kotlin", "react native", "supabase", "firebase", "figma", "stitch", "chatgpt", "claude", "codex"]) {
      expect(manifest).not.toMatch(new RegExp(`\\b${word}\\b`));
    }
  });

  it("golden path: idea → brief → scope gate → requirements; the spec gate covers requirements and tech", async () => {
    const { root, run } = await cafeSpot();
    expect(state(root)).toMatchObject({ current_stage: "idea", approved_gates: [] });
    expect(readFileSync(path.join(root, "docs/product/idea.md"), "utf8")).toBe("## Describe your software idea\n\nFind quiet cafes to work from\n");

    expect((await run(["next"])).stdout).toContain("Advanced: idea → brief");
    writeFile(root, "docs/product/brief.md", "# Brief\n\nDemand looks strong.\n");
    const refused = await run(["next"]);
    expect(refused.code).toBe(1);
    expect(refused.stderr).toContain("Error [ArtifactInvalid]");
    expect(refused.stderr).toContain("docs/product/brief.md: does not start with `## Decision summary`; `## Decision summary` has no `Verdict:` line; `## Decision summary` has no `Needs you:` line (write `none` when nothing needs the Human); has 0 source link(s) (at least 3)");
    writeFile(root, "docs/product/brief.md", validArtifact("Brief"));
    await run(["next"]);
    expect(state(root)).toMatchObject({ current_stage: "brief", status: "WAITING_FOR_HUMAN" });
    expect((await run(["approve"])).code).toBe(0);
    expect(state(root)).toMatchObject({ current_stage: "requirements", current_gate: null, approved_gates: ["scope"] });

    writeFile(root, "docs/spec/requirements.md", validArtifact("requirements"));
    expect((await run(["next"])).stdout).toContain("Advanced: requirements → tech");
    for (const f of ["docs/spec/tech.md", "docs/spec/commands.yaml"]) writeFile(root, f, validArtifact("tech"));
    await run(["next"]);
    const review = await run(["review"]);
    expect(review.code, review.stderr).toBe(0);
    for (const f of ["docs/spec/requirements.md", "docs/spec/tech.md", "docs/spec/commands.yaml"]) expect(review.stdout).toContain(f);
    expect((await run(["approve"])).code).toBe(0);
    // The spec gate locks requirements.md too: changing it makes the gate stale.
    writeFile(root, "docs/spec/requirements.md", validArtifact("requirements changed"));
    const blocked = await run(["next"]);
    expect(blocked.code).toBe(1);
    expect(blocked.stderr).toContain("docs/spec/requirements.md");
  });

  it("walks the full lifecycle to COMPLETED", async () => {
    const { root, run } = await cafeSpot();
    for (const stage of workflow.stages) {
      for (const output of stage.outputs) writeFile(root, output, validArtifact(stage.id));
      const next = await run(["next"]);
      expect(next.code, next.stderr).toBe(0);
      if (stage.gate) expect((await run(["approve"])).code).toBe(0);
    }
    expect(state(root)).toMatchObject({ status: "COMPLETED", current_stage: "ship" });
    expect(state(root).approved_gates).toHaveLength(5);
    expect(state(root).completed_stages).toHaveLength(11);
  });
});

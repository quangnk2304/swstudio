import path from "node:path";
import { describe, expect, it } from "vitest";
import { studio } from "../helpers/studio.js";
import { validArtifact } from "../helpers/fixtures.js";
import { writeFile } from "../helpers/tmp.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

async function cafeSpot() {
  const s = studio([REPO_WORKFLOWS]);
  await s.run(["new", "-w", "software@2.0.0", "-n", "Cafe Spot", "-i", "idea=Quiet cafes for remote work"]);
  const root = s.project("cafe-spot");
  return { root, run: (argv: string[], copied?: string[]) => s.run(argv, { cwd: root, copied }) };
}

describe("swstudio prompt", () => {
  it("has no instruction at the idea stage", async () => {
    const { run } = await cafeSpot();
    const r = await run(["prompt"]);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("Error [InstructionMissing]");
  });

  it("builds the current stage's package from instruction + context", async () => {
    const { run } = await cafeSpot();
    await run(["next"]);
    const r = await run(["prompt"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("# Brief — Cafe Spot");
    expect(r.stdout).toContain("Product Researcher and Strategist");
    expect(r.stdout).toContain("### `docs/product/idea.md`");
    expect(r.stdout).toContain("Quiet cafes for remote work");
    expect(r.stdout).toContain("- `docs/product/brief.md`");
  });

  it("builds any named stage and carries approved decisions", async () => {
    const { root, run } = await cafeSpot();
    await run(["next"]);
    writeFile(root, "docs/product/brief.md", validArtifact("B"));
    await run(["next"]);
    await run(["approve"]);
    const r = await run(["prompt", "tech"]);
    expect(r.stdout).toContain("Software Architect");
    expect(r.stdout).toContain("Gate `scope` (stage `brief`): `docs/product/idea.md`, `docs/product/brief.md`");
    expect(r.stdout).toContain("### `docs/spec/requirements.md`\n\n_(file does not exist yet)_");
    expect(r.stdout).toContain("must not influence the choice");
  });

  it("points the implementation stage at the workflow's starters", async () => {
    const { run } = await cafeSpot();
    const r = await run(["prompt", "build"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("Software Engineer (coding AI working in the project repository)");
    expect(r.stdout).toContain(`- Workflow files: \`${path.join(REPO_WORKFLOWS, "software/2.0.0")}\``);
    expect(r.stdout).toContain("List `starters/`");
    expect(r.stdout).toContain("### `docs/spec/tech.md`");
    expect(r.stdout).toContain("- `docs/execution/build-report.md`");
  });

  it("copies to the clipboard with --copy", async () => {
    const { run } = await cafeSpot();
    await run(["next"]);
    const copied: string[] = [];
    const r = await run(["prompt", "--copy"], copied);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("Copied the Prompt Package for brief");
    expect(r.stdout).toContain("save its result to: docs/product/brief.md");
    expect(copied).toHaveLength(1);
    expect(copied[0]).toContain("# Brief — Cafe Spot");
  });

  it("prints the package when no clipboard is available", async () => {
    const s = studio([REPO_WORKFLOWS]);
    await s.run(["new", "-w", "software@2.0.0", "-n", "Cafe Spot", "-i", "idea=x"]);
    const root = s.project("cafe-spot");
    await s.run(["next"], { cwd: root });
    const r = await s.run(["prompt", "--copy"], { cwd: root, copyFails: true });
    expect(r.code).toBe(0);
    expect(r.stderr).toContain("Could not copy to the clipboard");
    expect(r.stdout).toContain("# Brief — Cafe Spot");
  });

  it("rejects unknown stages", async () => {
    const { run } = await cafeSpot();
    const r = await run(["prompt", "nope"]);
    expect(r.stderr).toContain("Error [InputInvalid]");
    expect(r.stderr).toContain("requirements");
  });
});

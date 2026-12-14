import { describe, expect, it } from "vitest";
import { studio } from "../helpers/studio.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

async function cafeSpot() {
  const s = studio([REPO_WORKFLOWS]);
  await s.run(["new", "-w", "software@2.0.0", "-n", "Cafe Spot", "-i", "idea=x"]);
  const root = s.project("cafe-spot");
  return (argv: string[]) => s.run(argv, { cwd: root });
}

describe("swstudio explain", () => {
  it("explains the current stage and suggests the prompt", async () => {
    const run = await cafeSpot();
    await run(["next"]);
    const r = await run(["explain"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toBe(
      [
        "Current stage:\n  Brief (brief, 2/11)",
        "Purpose:\n  Research the market lightly, state the differentiator, and place every feature of the idea in a milestone.",
        "Agent:\n  swstudio-researcher (model opus)",
        "Inputs:\n  [x] docs/product/idea.md",
        "Expected output:\n  [ ] docs/product/brief.md",
        "Human Gate:\n  scope",
        "Suggested action:\n  swstudio prompt --copy",
      ].join("\n\n") + "\n",
    );
  });

  it("explains another stage with its gate", async () => {
    const run = await cafeSpot();
    const r = await run(["explain", "tech"]);
    expect(r.stdout).toContain("Stage (current: idea):\n  Tech (tech, 4/11)");
    expect(r.stdout).toContain("  [ ] docs/spec/requirements.md");
    expect(r.stdout).toContain("swstudio prompt tech --copy");
    expect(r.stdout).toContain("Human Gate:\n  spec");
  });

  it("falls back to the next action for manual stages", async () => {
    const run = await cafeSpot();
    expect((await run(["explain"])).stdout).toContain("All artifacts are present. Run `swstudio next`.");
    await run(["next"]);
    expect((await run(["explain", "idea"])).stdout).toContain("done by hand");
  });
});

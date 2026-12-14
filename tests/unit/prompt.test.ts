import { describe, expect, it } from "vitest";
import { approvedDecisions, buildPromptPackage, decisionSummary, renderPromptPackage } from "../../src/core/prompt/index.js";
import { initialState, type State } from "../../src/core/state/index.js";
import { abcMeta, abcWorkflow } from "../helpers/fixtures.js";
import { tempDir, writeFile } from "../helpers/tmp.js";

const workflow = abcWorkflow();
const instruction = { role: "Reviewer", objective: "Review B.", body: "- Be precise." };

describe("Prompt Package", () => {
  it("includes only declared context, approved decisions and stop conditions", () => {
    const root = tempDir();
    writeFile(root, "a.md", "Alpha with ``` fences");
    writeFile(root, "unrelated.md", "SECRET");
    const state: State = { ...initialState(workflow), current_stage: "c", completed_stages: ["a", "b"], approved_gates: ["b-review"] };
    const stageB = workflow.stages[1]!;
    const pkg = buildPromptPackage(root, abcMeta(), workflow, state, stageB, instruction, "vi");

    expect(pkg.context).toEqual([{ path: "a.md", content: "Alpha with ``` fences", summaryOnly: false }]);
    expect(pkg.approvedDecisions).toEqual([{ gate: "b-review", stage: "b", artifacts: ["a.md", "out/b.md"] }]);
    expect(pkg.expectedOutputs).toEqual(["out/b.md"]);
    expect(pkg.stopConditions.join()).toContain("gate `b-review`");
    expect(pkg.stopConditions.join()).toContain("Do not run `swstudio approve`, `swstudio reject` or `swstudio reopen`");

    const text = renderPromptPackage(pkg);
    expect(text).toContain("## Role\n\nReviewer");
    expect(text).toContain("````markdown\nAlpha with ``` fences\n````");
    expect(text).not.toContain("SECRET");
    expect(text).toContain(`- Workflow files: \`${workflow.dir}\``);
    expect(text).toContain("Never edit `.swstudio/` or `AI_STATUS.md`.");
    expect(text).toContain("## Language\n\nReply and write every artifact in Vietnamese.");
  });

  it("feeds the Human's rejection reason to the AI", () => {
    const state: State = { ...initialState(workflow), current_stage: "b", completed_stages: ["a"], rejections: { "b-review": "Line one\nLine two" } };
    const text = renderPromptPackage(buildPromptPackage(tempDir(), abcMeta(), workflow, state, workflow.stages[1]!, instruction, "en"));
    expect(text).toContain("## Rejected by the Human (revise first)\n\nThe Human rejected gate `b-review` with this reason:\n\n> Line one\n> Line two");
  });

  it("marks missing context and lists no decisions initially", () => {
    const pkg = buildPromptPackage(tempDir(), abcMeta(), workflow, initialState(workflow), workflow.stages[2]!, instruction, "en");
    expect(pkg.context).toEqual([{ path: "out/b.md", content: null, summaryOnly: false }]);
    expect(approvedDecisions(workflow, initialState(workflow))).toEqual([]);
    expect(renderPromptPackage(pkg)).toContain("_(file does not exist yet)_");
  });

  it("embeds only the Decision summary of an artifact that has one", () => {
    expect(decisionSummary("# A\n\n## Decision summary\n\n- go\n\n## Details\n\nlong")).toBe("## Decision summary\n\n- go");
    expect(decisionSummary("# A\n\nno summary")).toBeNull();

    const root = tempDir();
    writeFile(root, "a.md", "# A\n\n## Decision summary\n\nShort.\n\n## Evidence\n\nVERY LONG");
    const state: State = initialState(workflow);
    const pkg = buildPromptPackage(root, abcMeta(), workflow, state, workflow.stages[1]!, instruction, "en");
    expect(pkg.context).toEqual([{ path: "a.md", content: "## Decision summary\n\nShort.", summaryOnly: true }]);
    const text = renderPromptPackage(pkg);
    expect(text).not.toContain("VERY LONG");
    expect(text).toContain("Decision summary only. Read the full file");
  });
});

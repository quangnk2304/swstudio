import { readdirSync, readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeFileAtomic } from "../../src/core/fs/atomic-write.js";
import { appendHistory } from "../../src/core/history/index.js";
import { initialState, loadState, saveState, type State } from "../../src/core/state/index.js";
import { advance } from "../../src/core/state/transitions.js";
import { abcMeta, abcWorkflow } from "../helpers/fixtures.js";
import { tempDir, writeFile } from "../helpers/tmp.js";

function projectWithState(text: string): string {
  const root = tempDir();
  writeFile(root, ".swstudio/state.yaml", text);
  return root;
}

describe("atomic write", () => {
  it("replaces content and leaves no temp files", () => {
    const dir = tempDir();
    const file = path.join(dir, "state.yaml");
    writeFileAtomic(file, "one");
    writeFileAtomic(file, "two");
    expect(readFileSync(file, "utf8")).toBe("two");
    expect(readdirSync(dir)).toEqual(["state.yaml"]);
  });

  it("cleans up and keeps the target when rename fails", () => {
    const dir = tempDir();
    const target = path.join(dir, "target");
    mkdirSync(path.join(target, "occupied"), { recursive: true });
    expect(() => writeFileAtomic(target, "data")).toThrow();
    expect(readdirSync(dir)).toEqual(["target"]);
    expect(readdirSync(target)).toEqual(["occupied"]);
  });
});

describe("state persistence", () => {
  const workflow = abcWorkflow();
  const meta = abcMeta();

  it("round-trips the initial state with approved_gates: []", () => {
    const root = tempDir();
    mkdirSync(path.join(root, ".swstudio"));
    saveState(root, initialState(workflow));
    expect(readFileSync(path.join(root, ".swstudio/state.yaml"), "utf8")).toContain("approved_gates: []");
    expect(loadState(root, workflow, meta)).toEqual(initialState(workflow));
  });

  const valid = `schema_version: 1
workflow: { id: abc, version: 1.0.0 }
current_stage: b
status: WAITING_FOR_HUMAN
current_gate: b-review
completed_stages: [a]
approved_gates: []
`;

  it("loads a waiting state", () => {
    expect(loadState(projectWithState(valid), workflow, meta).current_gate).toBe("b-review");
  });

  it.each([
    ["broken yaml", "status: [\n"],
    ["missing approved_gates", valid.replace("approved_gates: []\n", "")],
    ["unknown status", valid.replace("WAITING_FOR_HUMAN", "DONE")],
    ["unknown stage", valid.replace("current_stage: b", "current_stage: z")],
    ["unknown approved gate", valid.replace("approved_gates: []", "approved_gates: [nope]")],
    ["duplicate approved gate", valid.replace("approved_gates: []", "approved_gates: [b-review, b-review]")],
    ["waiting without gate", valid.replace("current_gate: b-review", "current_gate: null")],
    ["gate while READY", valid.replace("WAITING_FOR_HUMAN", "READY")],
    ["workflow mismatch", valid.replace("version: 1.0.0", "version: 2.0.0")],
  ])("reports StateInvalid for %s", (_label, text) => {
    expect(() => loadState(projectWithState(text), workflow, meta)).toThrow(expect.objectContaining({ code: "StateInvalid" }));
  });
});

describe("history", () => {
  it("appends JSON lines with timestamps", () => {
    const root = tempDir();
    mkdirSync(path.join(root, ".swstudio"));
    const now = new Date("2026-10-18T00:00:00.000Z");
    appendHistory(root, [{ event: "STAGE_ENTERED", stage: "a" }], now);
    appendHistory(root, [{ event: "GATE_PENDING", stage: "b", gate: "b-review" }, { event: "WORKFLOW_COMPLETED" }], now);
    const lines = readFileSync(path.join(root, ".swstudio/history.jsonl"), "utf8").trimEnd().split("\n").map((l) => JSON.parse(l));
    expect(lines).toEqual([
      { event: "STAGE_ENTERED", stage: "a", ts: now.toISOString() },
      { event: "GATE_PENDING", stage: "b", gate: "b-review", ts: now.toISOString() },
      { event: "WORKFLOW_COMPLETED", ts: now.toISOString() },
    ]);
  });
});

describe("transitions", () => {
  const workflow = abcWorkflow();
  const at = (overrides: Partial<State>): State => ({ ...initialState(workflow), ...overrides });

  it("advances an ungated stage", () => {
    const t = advance(workflow, at({}));
    expect(t.state).toMatchObject({ current_stage: "b", status: "READY", completed_stages: ["a"] });
    expect(t.events.map((e) => e.event)).toEqual(["STAGE_COMPLETED", "STAGE_ENTERED"]);
  });

  it("stops at a gated stage without transitioning", () => {
    const t = advance(workflow, at({ current_stage: "b", completed_stages: ["a"] }));
    expect(t.state).toMatchObject({ current_stage: "b", status: "WAITING_FOR_HUMAN", current_gate: "b-review" });
    expect(t.events).toEqual([{ event: "GATE_PENDING", stage: "b", gate: "b-review" }]);
  });

  it("completes the workflow at the terminal stage", () => {
    const t = advance(workflow, at({ current_stage: "c", completed_stages: ["a", "b"], approved_gates: ["b-review"] }));
    expect(t.state).toMatchObject({ current_stage: "c", status: "COMPLETED", completed_stages: ["a", "b", "c"] });
    expect(t.events.at(-1)).toEqual({ event: "WORKFLOW_COMPLETED" });
  });

  it.each([
    ["waiting", { current_stage: "b", status: "WAITING_FOR_HUMAN", current_gate: "b-review" }],
    ["completed", { current_stage: "c", status: "COMPLETED" }],
    ["blocked", { status: "BLOCKED" }],
  ] as const)("rejects next while %s", (_label, overrides) => {
    expect(() => advance(workflow, at(overrides))).toThrow(expect.objectContaining({ code: "TransitionInvalid" }));
  });
});

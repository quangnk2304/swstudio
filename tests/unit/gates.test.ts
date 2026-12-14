import { mkdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { approve, pendingGate, reject, reopen } from "../../src/core/gates/index.js";
import { initialState, loadState, saveState, stateProblems, type State } from "../../src/core/state/index.js";
import { advance } from "../../src/core/state/transitions.js";
import { abcMeta, abcWorkflow } from "../helpers/fixtures.js";
import { tempDir } from "../helpers/tmp.js";

const workflow = abcWorkflow();
const waiting: State = {
  ...initialState(workflow),
  current_stage: "b",
  status: "WAITING_FOR_HUMAN",
  current_gate: "b-review",
  completed_stages: ["a"],
};

describe("Human Gates", () => {
  it("reports the pending gate only while waiting", () => {
    expect(pendingGate(waiting)).toBe("b-review");
    expect(pendingGate(initialState(workflow))).toBeNull();
  });

  it("approves: records gate once, completes stage, transitions, clears gate", () => {
    const t = approve(workflow, waiting, {});
    expect(t.state).toMatchObject({
      current_stage: "c",
      status: "READY",
      current_gate: null,
      completed_stages: ["a", "b"],
      approved_gates: ["b-review"],
    });
    expect(t.events).toEqual([
      { event: "GATE_APPROVED", stage: "b", gate: "b-review" },
      { event: "STAGE_COMPLETED", stage: "b" },
      { event: "STAGE_ENTERED", stage: "c" },
    ]);
  });

  it("accepts the pending gate id explicitly and rejects other ids", () => {
    expect(approve(workflow, waiting, {}, "b-review").state.current_stage).toBe("c");
    expect(() => approve(workflow, waiting, {}, "other")).toThrow(expect.objectContaining({ code: "GateNotPending" }));
  });

  it("rejects approval with no pending gate and leaves state untouched", () => {
    const ready = initialState(workflow);
    const snapshot = structuredClone(ready);
    expect(() => approve(workflow, ready, {})).toThrow(expect.objectContaining({ code: "GateNotPending" }));
    expect(ready).toEqual(snapshot);
  });

  it("rejects double approval", () => {
    const after = approve(workflow, waiting, {}).state;
    expect(() => approve(workflow, after, {})).toThrow(expect.objectContaining({ code: "GateNotPending" }));
  });

  it("cannot be bypassed by next", () => {
    expect(() => advance(workflow, waiting)).toThrow(expect.objectContaining({ code: "TransitionInvalid" }));
  });

  it("persists approved_gates canonically (reload without history)", () => {
    const root = tempDir();
    mkdirSync(path.join(root, ".swstudio"));
    saveState(root, approve(workflow, waiting, {}).state);
    expect(loadState(root, workflow, abcMeta()).approved_gates).toEqual(["b-review"]);
  });

  it("reject keeps the stage, clears the gate and records the reason; approve clears it", () => {
    const t = reject(workflow, waiting, "b-review", "More detail");
    expect(t.state).toMatchObject({ current_stage: "b", status: "READY", current_gate: null, rejections: { "b-review": "More detail" } });
    expect(stateProblems(t.state, workflow, abcMeta())).toEqual([]);
    const again = approve(workflow, { ...t.state, status: "WAITING_FOR_HUMAN", current_gate: "b-review" }, {});
    expect(again.state.rejections).toBeUndefined();
    expect(() => reject(workflow, initialState(workflow), "b-review", "x")).toThrow(/not waiting/);
  });

  it("reopen moves back and unapproves the stage's gate and every later one", () => {
    const done = approve(workflow, waiting, { "out/b.md": "a".repeat(64) }).state;
    const t = reopen(workflow, done, "a");
    expect(t.state).toMatchObject({ current_stage: "a", status: "READY", completed_stages: [], approved_gates: [] });
    expect(t.state.gate_hashes).toBeUndefined();
    expect(t.events[0]).toEqual({ event: "STAGE_REOPENED", stage: "a", from: "c", gates: ["b-review"] });
    expect(stateProblems(t.state, workflow, abcMeta())).toEqual([]);
    expect(() => reopen(workflow, done, "c")).toThrow(/cannot be reopened/);
    expect(() => reopen(workflow, done, "zzz")).toThrow(/"zzz" cannot be reopened/);
  });
});


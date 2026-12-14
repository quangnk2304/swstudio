import { StudioError } from "../errors/index.js";
import type { HistoryEvent } from "../history/index.js";
import type { Stage, Workflow } from "../workflow/schema.js";
import type { State } from "./index.js";

export interface Transition {
  state: State;
  events: HistoryEvent[];
}

export function currentStage(workflow: Workflow, state: State): Stage {
  const stage = workflow.stages.find((s) => s.id === state.current_stage);
  if (!stage) throw new Error(`invariant: current stage "${state.current_stage}" missing (state not validated?)`);
  return stage;
}

/** Marks the current stage complete and moves to `next`, or completes the workflow at a terminal stage. */
export function completeStage(workflow: Workflow, state: State): Transition {
  const stage = currentStage(workflow, state);
  const completed = [...state.completed_stages, stage.id];
  if (stage.next) {
    return {
      state: { ...state, status: "READY", current_gate: null, completed_stages: completed, current_stage: stage.next },
      events: [
        { event: "STAGE_COMPLETED", stage: stage.id },
        { event: "STAGE_ENTERED", stage: stage.next },
      ],
    };
  }
  return {
    state: { ...state, status: "COMPLETED", current_gate: null, completed_stages: completed },
    events: [{ event: "STAGE_COMPLETED", stage: stage.id }, { event: "WORKFLOW_COMPLETED" }],
  };
}

/**
 * The `next` transition. Pure: callers validate artifacts before persisting.
 * Gated stage → WAITING_FOR_HUMAN (no transition). Ungated → complete stage.
 */
export function advance(workflow: Workflow, state: State): Transition {
  if (state.status === "WAITING_FOR_HUMAN") {
    throw new StudioError("TransitionInvalid", {
      what: `Stage "${state.current_stage}" is waiting for Human approval of gate "${state.current_gate}".`,
      why: "A required Human Gate cannot be bypassed with `next`.",
      next: "Review the stage outputs, then run `swstudio approve`.",
    });
  }
  if (state.status === "COMPLETED") {
    throw new StudioError("TransitionInvalid", {
      what: "The workflow is already completed.",
      why: `The terminal stage "${state.current_stage}" has been completed.`,
      next: "Nothing left to advance. Start a new project with `swstudio new` if needed.",
    });
  }
  if (state.status !== "READY") {
    throw new StudioError("TransitionInvalid", {
      what: `Cannot advance from status ${state.status}.`,
      why: "V0.1 only advances from READY.",
      next: `Restore a valid state, or inspect it with \`swstudio status\`.`,
    });
  }
  const stage = currentStage(workflow, state);
  if (stage.gate) {
    return {
      state: { ...state, status: "WAITING_FOR_HUMAN", current_gate: stage.gate.id },
      events: [{ event: "GATE_PENDING", stage: stage.id, gate: stage.gate.id }],
    };
  }
  return completeStage(workflow, state);
}

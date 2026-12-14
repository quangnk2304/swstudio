import { StudioError } from "../errors/index.js";
import type { HistoryEvent } from "../history/index.js";
import type { State } from "../state/index.js";
import { completeStage, currentStage, type Transition } from "../state/transitions.js";
import type { Workflow } from "../workflow/schema.js";

/** The gate the project is waiting on, or null. */
export function pendingGate(state: State): string | null {
  return state.status === "WAITING_FOR_HUMAN" ? state.current_gate : null;
}

/**
 * Approves the pending gate. Pure: records the gate once in approved_gates with the sha256 of its
 * stage outputs, completes the stage and transitions, all in the returned state so callers persist it in one atomic write.
 */
export function approve(workflow: Workflow, state: State, hashes: Record<string, string>, gateId?: string, note?: string): Transition {
  const pending = pendingGate(state);
  if (!pending) {
    throw new StudioError("GateNotPending", {
      what: "No Human Gate is pending.",
      why: `Stage "${state.current_stage}" has status ${state.status}; approvals only apply while WAITING_FOR_HUMAN.`,
      next: "Run `swstudio status` to see the current stage, or `swstudio next` to reach its gate.",
    });
  }
  if (gateId !== undefined && gateId !== pending) {
    throw new StudioError(
      "GateNotPending",
      {
        what: `Gate "${gateId}" is not pending.`,
        why: `The pending gate is "${pending}".`,
        next: `Run \`swstudio approve ${pending}\` (or \`swstudio approve\`) after reviewing the stage outputs.`,
      },
      { requested: gateId, pending },
    );
  }
  if (state.approved_gates.includes(pending)) {
    throw new StudioError("StateInvalid", {
      what: `Gate "${pending}" is pending but already recorded as approved.`,
      why: "V0.1 has no re-approval; state.yaml is inconsistent.",
      next: "Restore .swstudio/state.yaml from git history.",
    });
  }
  const stage = currentStage(workflow, state);
  const { [pending]: _rejected, ...rejections } = state.rejections ?? {};
  const completed = completeStage(workflow, {
    ...state,
    approved_gates: [...state.approved_gates, pending],
    gate_hashes: { ...state.gate_hashes, [pending]: hashes },
    rejections: Object.keys(rejections).length ? rejections : undefined,
  });
  const approved: HistoryEvent = { event: "GATE_APPROVED", stage: stage.id, gate: pending, ...(note ? { note } : {}) };
  return { state: completed.state, events: [approved, ...completed.events] };
}

/** Rejects the pending gate: the stage goes back to READY for the AI to revise, with the Human's reason. Pure. */
export function reject(workflow: Workflow, state: State, gateId: string, reason: string): Transition {
  const pending = pendingGate(state);
  if (pending !== gateId) {
    throw new StudioError("GateNotPending", {
      what: `Gate "${gateId}" is not waiting for approval.`,
      why: pending ? `The pending gate is "${pending}".` : `Stage "${state.current_stage}" has status ${state.status}.`,
      next: pending ? `Run \`swstudio reject ${pending} --reason "…"\`.` : "Only a pending gate can be rejected; use `swstudio reopen <stage>` for an approved one.",
    });
  }
  const stage = currentStage(workflow, state);
  return {
    state: { ...state, status: "READY", current_gate: null, rejections: { ...state.rejections, [gateId]: reason } },
    events: [{ event: "GATE_REJECTED", stage: stage.id, gate: gateId, reason }],
  };
}

/**
 * Moves back to an earlier, completed stage (D-048). It and every later stage become not completed and their
 * gates unapproved, so each is approved again on the way forward. History keeps the earlier approvals. Pure.
 */
export function reopen(workflow: Workflow, state: State, stageId: string): Transition {
  const index = workflow.stages.findIndex((s) => s.id === stageId);
  if (index < 0 || !state.completed_stages.includes(stageId)) {
    throw new StudioError("TransitionInvalid", {
      what: `Stage "${stageId}" cannot be reopened.`,
      why: index < 0 ? `${workflow.id}@${workflow.version} has no stage "${stageId}".` : "Only a completed stage can be reopened.",
      next: `Run \`swstudio status\` to see the completed stages${state.current_gate ? `, or reject the pending gate with \`swstudio reject ${state.current_gate} --reason "…"\`` : ""}.`,
    });
  }
  const later = new Set(workflow.stages.slice(index).map((s) => s.id));
  const gates = workflow.stages.slice(index).flatMap((s) => (s.gate && state.approved_gates.includes(s.gate.id) ? [s.gate.id] : []));
  const drop = <T>(record: Record<string, T> | undefined) => {
    const kept = Object.fromEntries(Object.entries(record ?? {}).filter(([g]) => !gates.includes(g)));
    return Object.keys(kept).length ? kept : undefined;
  };
  return {
    state: {
      ...state,
      current_stage: stageId,
      status: "READY",
      current_gate: null,
      completed_stages: state.completed_stages.filter((s) => !later.has(s)),
      approved_gates: state.approved_gates.filter((g) => !gates.includes(g)),
      gate_hashes: drop(state.gate_hashes),
      rejections: drop(state.rejections),
    },
    events: [{ event: "STAGE_REOPENED", stage: stageId, from: state.current_stage, gates }, { event: "STAGE_ENTERED", stage: stageId }],
  };
}

/**
 * Re-approves an already approved gate whose outputs changed (stale) or were never hashed (unverified):
 * records the current hashes without moving the workflow. Pure; callers decide which gates qualify.
 */
export function reapprove(workflow: Workflow, state: State, gateId: string, hashes: Record<string, string>): Transition {
  const stage = workflow.stages.find((s) => s.gate?.id === gateId);
  if (!stage || !state.approved_gates.includes(gateId)) {
    throw new StudioError("GateNotPending", {
      what: `Gate "${gateId}" has not been approved yet.`,
      why: "Only an approved gate whose outputs changed can be approved again.",
      next: "Run `swstudio status` to see the pending gate.",
    });
  }
  return {
    state: { ...state, gate_hashes: { ...state.gate_hashes, [gateId]: hashes } },
    events: [{ event: "GATE_REAPPROVED", stage: stage.id, gate: gateId }],
  };
}

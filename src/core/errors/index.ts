export const ERROR_CODES = [
  "ProjectNotFound",
  "ProjectAlreadyExists",
  "ProjectInvalid",
  "WorkflowNotFound",
  "WorkflowInvalid",
  "WorkflowVersionUnavailable",
  "StateInvalid",
  "ArtifactMissing",
  "ArtifactInvalid",
  "GateNotPending",
  "TransitionInvalid",
  "ConfigMissing",
  "ConfigInvalid",
  "UnsafePath",
  "InputInvalid",
  "InstructionMissing",
  "GateStale",
  "ProjectBusy",
  "StateConflict",
  "HumanOnly",
  "LocalModelFailed",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/** Every user-facing error explains what happened, why, and what to do next. */
export interface ErrorExplanation {
  what: string;
  why: string;
  next: string;
}

export class StudioError extends Error {
  readonly code: ErrorCode;
  readonly why: string;
  readonly next: string;
  readonly details: Record<string, unknown>;

  constructor(code: ErrorCode, explanation: ErrorExplanation, details: Record<string, unknown> = {}) {
    super(explanation.what);
    this.name = code;
    this.code = code;
    this.why = explanation.why;
    this.next = explanation.next;
    this.details = details;
  }

  get what(): string {
    return this.message;
  }
}

export function isStudioError(error: unknown): error is StudioError {
  return error instanceof StudioError;
}

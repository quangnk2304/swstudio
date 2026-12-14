import { StudioError } from "../core/errors/index.js";
import { assertStageArtifacts, gateIntegrity, gateOutputs, hashArtifacts } from "../core/artifacts/index.js";
import { checkStageArtifacts } from "../core/artifacts/checks.js";
import { approve, reapprove, reject, reopen } from "../core/gates/index.js";
import type { HistoryEvent } from "../core/history/index.js";
import { changeFile, HISTORY_FILE, PROJECT_FILE, STATUS_DOCUMENT } from "../core/project/index.js";
import { advance, currentStage, type Transition } from "../core/state/transitions.js";
import { computeStatus, type ProjectStatus } from "../core/status/index.js";
import type { Grant } from "../core/grants/index.js";
import type { Stage } from "../core/workflow/schema.js";
import type { AppContext } from "./environment.js";
import { recordInGit } from "./git.js";
import { consumeGrant, requireHumanGrant } from "./human-actions.js";
import { taskStateFile } from "./automation.js";
import { commitTransition, openProject, withProjectLock, type OpenProject } from "./open-project.js";

export function getProjectStatus(ctx: AppContext): ProjectStatus {
  const project = openProject(ctx);
  return computeStatus(project.root, project.meta, project.workflow, project.state, project.change);
}

export interface TransitionResult {
  outcome: "advanced" | "waiting" | "completed" | "reapproved" | "rejected" | "reopened";
  fromStage: string;
  toStage: string;
  /** Gate approved by this command (approve only). */
  approvedGate: string | null;
  events: HistoryEvent[];
  status: ProjectStatus;
  /** Git per stage: the stage commit and the approval tag, when made. */
  commit: string | null;
  tag: string | null;
  /** Things the Human should know (skipped commit, recovered lock). */
  notices: string[];
}

interface Decision {
  transition: Transition;
  /** Human grant to delete once the command has acted (approve inside Claude Code). */
  grant?: Grant | null;
  /** Stage whose artifacts are validated and committed. */
  stage: Stage;
  approvedGate: string | null;
  message: string;
  /** Set for reject and reopen, which neither need nor check the stage's artifacts. */
  outcome?: "reapproved" | "rejected" | "reopened";
}

/** Studio files committed with every stage (`.gitignore` because `new`/`migrate` manage its runtime entries). */
const studioFiles = (p: OpenProject) => [PROJECT_FILE, p.stateFile, taskStateFile(p), ...(p.change ? [changeFile(p.change.change.id)] : []), HISTORY_FILE, STATUS_DOCUMENT, ".gitignore"];

function assertNoStaleGates(project: OpenProject): void {
  const stale = gateIntegrity(project.root, project.workflow, project.state).stale[0];
  if (!stale) return;
  throw new StudioError("GateStale", {
    what: `Gate "${stale.gate}" is stale: ${stale.changed.join(", ")} changed after it was approved.`,
    why: "Approved artifacts are locked (D-048); later stages must not build on unapproved changes.",
    next: `Review the change, then run \`swstudio approve ${stale.gate}\` to approve it again, or restore the files from git.`,
  });
}

/** Content rules of the stage's outputs (P2b): `next` and `approve` refuse to pass artifacts that break them. */
function assertArtifactChecks(root: string, stage: Stage): void {
  const problems = checkStageArtifacts(root, stage);
  if (problems.length === 0) return;
  throw new StudioError(
    "ArtifactInvalid",
    {
      what: `Stage "${stage.id}" has artifacts that break the workflow's rules.`,
      why: problems.map((p) => `${p.path}: ${p.problems.join("; ")}`).join("\n"),
      next: "Fix the files (run `swstudio check artifacts` to see every problem), then run the command again.",
    },
    { problems },
  );
}

function run(ctx: AppContext, command: string, expectedStage: string | undefined, decide: (p: OpenProject) => Decision): TransitionResult {
  return withProjectLock(ctx, command, (_root, notices) => {
    const project = openProject(ctx);
    // A caller showing a stage passes it, so a double click or a second tab cannot advance twice.
    if (expectedStage !== undefined && expectedStage !== project.state.current_stage) {
      throw new StudioError("TransitionInvalid", {
        what: `The project is no longer at stage "${expectedStage}".`,
        why: `It is now at "${project.state.current_stage}" (${project.state.status}); the action was meant for an older view.`,
        next: "Refresh, check the current stage, then act again.",
      });
    }
    // Status checks first (pure), then the artifact contract, then one atomic state write, then git.
    const decision = decide(project);
    if (!decision.outcome || decision.outcome === "reapproved") {
      assertStageArtifacts(project.root, decision.stage);
      assertArtifactChecks(project.root, decision.stage);
    }
    const status = commitTransition(project, decision.transition.state, decision.transition.events);
    consumeGrant(project.root, decision.grant ?? null);
    const git = recordInGit(project.root, ctx.env, [...decision.stage.outputs, ...studioFiles(project)], decision.message, decision.approvedGate ?? undefined);
    const next = decision.transition.state;
    return {
      outcome: decision.outcome
        ? decision.outcome
        : next.status === "WAITING_FOR_HUMAN"
            ? "waiting"
            : next.status === "COMPLETED"
              ? "completed"
              : "advanced",
      fromStage: project.state.current_stage,
      toStage: next.current_stage,
      approvedGate: decision.approvedGate,
      events: decision.transition.events,
      status,
      commit: git.commit,
      tag: git.tag,
      notices: git.notice ? [...notices, git.notice] : notices,
    };
  });
}

/** `next`: validate the current stage's artifacts, then stop at its gate or move on. */
export function advanceWorkflow(ctx: AppContext, expectedStage?: string): TransitionResult {
  return run(ctx, "next", expectedStage, (p) => {
    assertNoStaleGates(p);
    const stage = currentStage(p.workflow, p.state);
    return { transition: advance(p.workflow, p.state), stage, approvedGate: null, message: `swstudio: ${stage.id} outputs` };
  });
}

/**
 * `approve`: pass the pending gate after revalidating the stage's artifacts and record their hashes.
 * Naming an already approved gate that is stale or unverified approves it again (new hashes, new tag).
 */
export function approveGate(ctx: AppContext, gateId?: string, expectedStage?: string, note?: string): TransitionResult {
  return run(ctx, "approve", expectedStage, (p) => {
    if (gateId !== undefined && p.state.approved_gates.includes(gateId)) {
      const integrity = gateIntegrity(p.root, p.workflow, p.state);
      if (!integrity.unverified.includes(gateId) && !integrity.stale.some((g) => g.gate === gateId)) {
        throw new StudioError("GateNotPending", {
          what: `Gate "${gateId}" is already approved and its outputs are unchanged.`,
          why: "Approving again is only needed after its outputs change.",
          next: "Run `swstudio status` to see what is pending.",
        });
      }
      const stage = p.workflow.stages.find((s) => s.gate?.id === gateId)!;
      const hashes = hashArtifacts(p.root, gateOutputs(p.workflow, stage));
      const grant = requireHumanGrant(ctx, p.root, "approve", gateId, hashes);
      const transition = reapprove(p.workflow, p.state, gateId, hashes);
      return { transition, stage, approvedGate: gateId, message: `swstudio: approve ${gateId} again`, outcome: "reapproved", grant };
    }
    assertNoStaleGates(p);
    const stage = currentStage(p.workflow, p.state);
    const hashes = hashArtifacts(p.root, gateOutputs(p.workflow, stage));
    const transition = approve(p.workflow, p.state, hashes, gateId, note?.trim() || undefined);
    const gate = transition.events.find((e) => e.event === "GATE_APPROVED")?.gate ?? null;
    const grant = gate ? requireHumanGrant(ctx, p.root, "approve", gate, hashes) : null;
    return { transition, stage, approvedGate: gate, message: `swstudio: approve ${gate}`, grant };
  });
}

/** `reject`: Human-only. Sends the pending gate's stage back to the AI with the reason (fed into its next Prompt Package). */
export function rejectGate(ctx: AppContext, gateId: string, reason: string, expectedStage?: string): TransitionResult {
  const why = reason.trim();
  if (!why) {
    throw new StudioError("InputInvalid", {
      what: "A rejection needs a reason.",
      why: "The reason is what the AI revises against on its next run.",
      next: `Run \`swstudio reject ${gateId} --reason "<what to change>"\`.`,
    });
  }
  return run(ctx, "reject", expectedStage, (p) => {
    const transition = reject(p.workflow, p.state, gateId, why);
    const stage = currentStage(p.workflow, p.state);
    const grant = requireHumanGrant(ctx, p.root, "reject", gateId, hashArtifacts(p.root, gateOutputs(p.workflow, stage)));
    return { transition, stage, approvedGate: null, message: `swstudio: reject ${gateId}`, outcome: "rejected", grant };
  });
}

/** `reopen`: Human-only. Goes back to a completed stage; it and every later gate are approved again on the way forward (D-048). */
export function reopenStage(ctx: AppContext, stageId: string): TransitionResult {
  return run(ctx, "reopen", undefined, (p) => {
    const transition = reopen(p.workflow, p.state, stageId);
    const stage = p.workflow.stages.find((s) => s.id === stageId)!;
    const grant = requireHumanGrant(ctx, p.root, "reopen", stageId, {});
    return { transition, stage, approvedGate: null, message: `swstudio: reopen ${stageId}`, outcome: "reopened", grant };
  });
}

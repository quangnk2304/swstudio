import type { Command } from "commander";
import { advanceWorkflow, approveGate, getProjectStatus, rejectGate, reopenStage, reviewGate, type GateReview, type TransitionResult } from "../../application/index.js";
import type { CliRun } from "../program.js";
import { renderStatus } from "../render/status.js";

/** One or two lines saying what the command did. */
export function transitionSummary(result: TransitionResult): string {
  const head = result.approvedGate ? `Approved gate ${result.approvedGate}${result.outcome === "reapproved" ? " again" : ""}.\n` : "";
  const git = result.commit || result.tag ? `\n${[result.commit && `Committed ${result.commit}`, result.tag && `tagged ${result.tag}`].filter(Boolean).join("; ")}.` : "";
  const body =
    result.outcome === "rejected"
      ? `Rejected gate ${result.status.rejection?.gate}. Stage ${result.fromStage} is back with the AI; the reason is in its next Prompt Package.`
      : result.outcome === "reopened"
      ? `Reopened ${result.toStage} (from ${result.fromStage}). It and every later gate are approved again on the way forward.`
      : result.outcome === "reapproved"
      ? `Recorded its current outputs as approved.${result.status.staleGates.length ? " Other gates are still stale." : ""}`
      : result.outcome === "waiting"
      ? `Stage ${result.fromStage} is complete and waiting for Human approval (gate ${result.status.pendingGate}).`
      : result.outcome === "completed"
        ? `Stage ${result.fromStage} completed. Workflow completed.`
        : `Advanced: ${result.fromStage} → ${result.toStage}`;
  return `${head}${body}${git}\n`;
}

/** Notices (skipped commit, recovered lock) go to stderr so stdout stays the result. */
export function reportNotices(run: CliRun, result: TransitionResult): TransitionResult {
  for (const notice of result.notices) run.io.err(`Notice: ${notice}\n`);
  return result;
}

/** Below this many lines the short review prints everything: there is nothing worth folding. */
const SHORT_LIMIT = 60;

/**
 * `review --short` (D-113) folds only the explanations: every Verdict, every Needs you item, every open question, the
 * problems and the checklist are always printed. A file without a Verdict or Needs you line is printed in full.
 */
export function renderReview(r: GateReview, short = false): string {
  const full = renderReviewFiles(r, false);
  const files = short && full.join("\n").split("\n").length > SHORT_LIMIT ? renderReviewFiles(r, true) : full;
  return renderReviewWith(r, files);
}

function renderReviewFiles(r: GateReview, short: boolean): string[] {
  const out: string[] = [];
  for (const f of r.files) {
    out.push(`## ${f.path}${f.exists ? "" : " (missing)"}`, "");
    if (short && f.verdict !== null && f.needsYou !== null) {
      out.push(`Verdict: ${f.verdict}`, `Needs you: ${f.needsYou.length ? "" : "none"}`, ...f.needsYou.map((n) => `- ${n}`), `(full summary: swstudio review, or ${f.path})`, "");
    } else if (f.summary) out.push(f.summary, "");
    for (const q of f.questions) out.push(q, "");
  }
  return out;
}

function renderReviewWith(r: GateReview, files: string[]): string {
  const out = [`Gate ${r.gate} (stage ${r.stage})${r.kind === "stale" ? ": approved, then changed" : ""}`, "", ...files];
  if (r.problems.length) out.push("Problems:", ...r.problems.map((p) => `- ${p.path}: ${p.problems.join("; ")}`), "");
  if (r.checklist.length) out.push("Checklist:", ...r.checklist.map((c) => `- [ ] ${c}`), "");
  if (r.lastApproval) out.push(`Changes since ${r.lastApproval.tag}:`, r.lastApproval.diff.trim() || "(none)", "");
  out.push(`Then the Human types: duyệt ${r.gate} (/swstudio-approve ${r.gate})${r.kind === "pending" ? `, or trả lại ${r.gate} <reason> (/swstudio-reject ${r.gate} <reason>)` : ""}`);
  return `${out.join("\n")}\n`;
}

function renderTransition(run: CliRun, result: TransitionResult): string {
  return `${transitionSummary(reportNotices(run, result))}\n${renderStatus(result.status)}`;
}

export function registerProjectCommands(program: Command, run: CliRun): void {
  program
    .command("status")
    .description("Show the current project's stage, gate, missing artifacts and next action")
    .action(() => run.io.out(renderStatus(getProjectStatus(run.io))));

  program
    .command("next")
    .description("Validate the current stage's artifacts and advance (or stop at its Human Gate)")
    .action(() => run.io.out(renderTransition(run, advanceWorkflow(run.io))));

  program
    .command("approve")
    .argument("[gate]", "gate id to approve (defaults to the pending gate)")
    .option("--note <text>", "note recorded with the approval")
    .description("Approve the pending Human Gate and advance, or approve a stale gate again after its outputs changed")
    .action((gate: string | undefined, options: { note?: string }) => run.io.out(renderTransition(run, approveGate(run.io, gate, undefined, options.note))));

  program
    .command("reject")
    .argument("<gate>", "the pending gate")
    .requiredOption("--reason <text>", "what the AI must change; fed into its next Prompt Package")
    .description("Reject the pending Human Gate: the stage goes back to the AI with your reason")
    .action((gate: string, options: { reason: string }) => run.io.out(renderTransition(run, rejectGate(run.io, gate, options.reason))));

  program
    .command("reopen")
    .argument("<stage>", "a completed stage")
    .description("Go back to a completed stage; it and every later gate are approved again on the way forward")
    .action((stage: string) => run.io.out(renderTransition(run, reopenStage(run.io, stage))));

  program
    .command("review")
    .argument("[gate]", "gate to review (defaults to the stale or pending gate)")
    .description("Show what to review at a gate: summaries, open questions, checklist and changes since the last approval")
    .option("--short", "fold the explanations; every Verdict, Needs you item, open question and the checklist stay")
    .action((gate: string | undefined, opts: { short?: boolean }) => run.io.out(renderReview(reviewGate(run.io, gate), opts.short ?? false)));
}

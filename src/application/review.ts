import { readFileSync } from "node:fs";
import { checkStageArtifacts, decisionLines, decisionSummary, sectionsTitled, type ArtifactProblems } from "../core/artifacts/checks.js";
import { gateIntegrity, gateOutputs, missingArtifacts } from "../core/artifacts/index.js";
import { StudioError } from "../core/errors/index.js";
import { resolveInside } from "../core/fs/safe-path.js";
import { pendingGate } from "../core/gates/index.js";
import type { AppContext } from "./environment.js";
import { diffSinceLastApproval } from "./git.js";
import { openProject } from "./open-project.js";

export interface ArtifactCheckResult {
  /** Stages whose existing outputs were checked: every completed stage and the current one. */
  stages: string[];
  problems: ArtifactProblems[];
  ok: boolean;
}

/** `check artifacts`: the workflow's content rules on every existing output so far. Read-only, no tokens. */
export function checkArtifacts(ctx: AppContext): ArtifactCheckResult {
  const { root, workflow, state } = openProject(ctx);
  const stages = workflow.stages.filter((s) => state.completed_stages.includes(s.id) || s.id === state.current_stage);
  const problems = stages.flatMap((s) => checkStageArtifacts(root, s));
  return { stages: stages.map((s) => s.id), problems, ok: problems.length === 0 };
}

export interface ReviewFile {
  path: string;
  exists: boolean;
  summary: string | null;
  /** The summary's `Verdict:` line, or null (D-113). */
  verdict: string | null;
  /** What the Human must decide, fix or accept, from the summary's `Needs you:` list; null when it has none. */
  needsYou: string[] | null;
  /** Open questions and Assumptions sections, headings included. */
  questions: string[];
}

export interface GateReview {
  gate: string;
  stage: string;
  /** "pending": first decision at this gate; "stale": approved, then its outputs changed. */
  kind: "pending" | "stale";
  files: ReviewFile[];
  problems: ArtifactProblems[];
  checklist: string[];
  checklistI18n: Record<string, string[]>;
  /** Changes since the last approval tag of this gate, when there is one. */
  lastApproval: { tag: string; diff: string } | null;
}

const QUESTIONS = /open questions|assumptions|câu hỏi mở|giả định/i;

/** Everything the Human needs to decide a gate: summaries, open questions, checklist and the diff since the last approval. Read-only. */
export function reviewGate(ctx: AppContext, gateId?: string): GateReview {
  const { root, workflow, state } = openProject(ctx);
  const stale = gateIntegrity(root, workflow, state).stale.map((g) => g.gate);
  const gate = gateId ?? stale[0] ?? pendingGate(state);
  const stage = gate ? workflow.stages.find((s) => s.gate?.id === gate) : undefined;
  if (!gate || !stage?.gate || (gate !== pendingGate(state) && !stale.includes(gate))) {
    throw new StudioError("GateNotPending", {
      what: gate ? `Gate "${gate}" has nothing to review.` : "No gate is waiting for review.",
      why: "Only a pending gate, or an approved gate whose outputs changed, needs the Human's decision.",
      next: "Run `swstudio status` to see what is pending.",
    });
  }
  const covered = gateOutputs(workflow, stage);
  const missing = new Set(missingArtifacts(root, covered));
  const files = covered.map((p): ReviewFile => {
    if (missing.has(p)) return { path: p, exists: false, summary: null, verdict: null, needsYou: null, questions: [] };
    const content = readFileSync(resolveInside(root, p), "utf8");
    const summary = decisionSummary(content);
    return { path: p, exists: true, summary, ...(summary ? decisionLines(summary) : { verdict: null, needsYou: null }), questions: sectionsTitled(content, QUESTIONS) };
  });
  return {
    gate,
    stage: stage.id,
    kind: stale.includes(gate) ? "stale" : "pending",
    files,
    // Every stage the gate covers, not only its own (D-112).
    problems: workflow.stages.filter((s) => s.outputs.some((o) => covered.includes(o))).flatMap((s) => checkStageArtifacts(root, s)),
    checklist: stage.gate.checklist,
    checklistI18n: Object.fromEntries(Object.entries(stage.gate.i18n ?? {}).map(([lang, t]) => [lang, t.checklist])),
    lastApproval: diffSinceLastApproval(root, ctx.env, gate, covered),
  };
}

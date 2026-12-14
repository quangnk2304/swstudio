import { describe, expect, it } from "vitest";
import type { GateReview } from "../../src/application/index.js";
import { renderReview } from "../../src/cli/commands/project.js";
import { checkArtifact, decisionLines } from "../../src/core/artifacts/checks.js";

const long = (n: number) => Array.from({ length: n }, (_, i) => `- explanation line ${i + 1}`).join("\n");

function review(files: GateReview["files"]): GateReview {
  return { gate: "accept", stage: "accept", kind: "pending", files, problems: [], checklist: ["You tried a real build"], checklistI18n: {}, lastApproval: null };
}

describe("Verdict and Needs you (D-113)", () => {
  it("reads the verdict and every item the Human must decide, inline or as bullets", () => {
    expect(decisionLines("## Decision summary\n\n**Verdict:** pass\n**Needs you:** none.\n\n- more")).toEqual({ verdict: "pass", needsYou: [] });
    expect(decisionLines("## Decision summary\n\n- **Verdict:** fail, 1 high\n- **Needs you:**\n  - Fix SEC-004 token in logs\n  - Accept: no rate limit\n- other")).toEqual({
      verdict: "fail, 1 high",
      needsYou: ["Fix SEC-004 token in logs", "Accept: no rate limit"],
    });
    expect(decisionLines("## Decision summary\n\nVerdict: ok\nNeeds you:\n- choose A or B\n\nrest")).toEqual({ verdict: "ok", needsYou: ["choose A or B"] });
    expect(decisionLines("## Decision summary\n\n- go")).toEqual({ verdict: null, needsYou: null });
  });

  it("is required by the decision_lines rule", () => {
    expect(checkArtifact("## Decision summary\n\n- go\n", { ids: [], decision_lines: true })).toEqual([
      "`## Decision summary` has no `Verdict:` line",
      "`## Decision summary` has no `Needs you:` line (write `none` when nothing needs the Human)",
    ]);
    expect(checkArtifact("## Decision summary\n\n**Verdict:** go\n**Needs you:** none\n", { ids: [], decision_lines: true })).toEqual([]);
  });
});

describe("review --short", () => {
  const security = `## Decision summary\n\n**Verdict:** fail\n**Needs you:**\n- Fix the critical SEC-002 finding\n\n${long(25)}`;
  const validation = `## Decision summary\n\n**Verdict:** pass\n**Needs you:** none\n\n${long(25)}`;
  const files = [
    { path: "docs/execution/validation-report.md", exists: true, summary: validation, verdict: "pass", needsYou: [], questions: ["## Open questions\n\n- Which locale first?"] },
    { path: "docs/execution/security-report.md", exists: true, summary: security, verdict: "fail", needsYou: ["Fix the critical SEC-002 finding"], questions: [] },
    { path: "docs/execution/acceptance.md", exists: true, summary: `## Decision summary\n\n${long(5)}`, verdict: null, needsYou: null, questions: [] },
  ];

  it("folds only explanations: verdicts, Needs you items, questions and the checklist all stay", () => {
    const out = renderReview(review(files), true);
    expect(out).toContain("Verdict: fail\nNeeds you: \n- Fix the critical SEC-002 finding");
    expect(out).toContain("Verdict: pass\nNeeds you: none");
    expect(out).toContain("- Which locale first?");
    expect(out).toContain("- [ ] You tried a real build");
    expect(out).not.toContain("explanation line 25");
    // A file without the two lines is never folded.
    expect(out).toContain("## docs/execution/acceptance.md\n\n## Decision summary\n\n- explanation line 1");
    expect(out).toContain("duyệt accept (/swstudio-approve accept)");
  });

  it("prints everything when it is short anyway, and in full without --short", () => {
    expect(renderReview(review(files))).toContain("explanation line 25");
    expect(renderReview(review(files.slice(2)), true)).toContain("explanation line 5");
  });
});

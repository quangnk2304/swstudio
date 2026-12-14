import { readFileSync, statSync } from "node:fs";
import { resolveInside } from "../fs/safe-path.js";
import type { ArtifactCheck, Stage } from "../workflow/schema.js";

/** The `## Decision summary` section of a Markdown artifact (heading included), or null when it has none. */
export function decisionSummary(content: string): string | null {
  const start = /^## Decision summary[ \t]*$/m.exec(content);
  if (!start) return null;
  const rest = content.slice(start.index + start[0].length);
  const end = /^#{1,2} /m.exec(rest);
  return `${start[0]}${end ? rest.slice(0, end.index) : rest}`.trimEnd();
}

const LABEL = (name: string) => new RegExp(`^\\s*(?:[-*]\\s+)?\\**${name}\\**\\s*:\\s*\\**\\s*(.*)$`, "i");
const VERDICT = LABEL("Verdict");
const NEEDS_YOU = LABEL("Needs you");
const NOTHING = /^(none|nothing|không có|không)\.?$/iu;

export interface DecisionLines {
  /** The text after `Verdict:`, or null when the summary has no such line. */
  verdict: string | null;
  /** Items of the `Needs you:` list ("none" gives an empty list), or null when the summary has no such line. */
  needsYou: string[] | null;
}

/**
 * The two fixed parts of a Decision summary (D-113): `Verdict:` on one line, and `Needs you:` followed by what the
 * Human must decide, fix or accept (on the same line or as the bullets right under it).
 */
export function decisionLines(summary: string): DecisionLines {
  const lines = summary.split("\n");
  const verdict = lines.map((l) => VERDICT.exec(l)?.[1]?.replace(/\*+$/, "").trim()).find((v) => v !== undefined) ?? null;
  const at = lines.findIndex((l) => NEEDS_YOU.test(l));
  if (at < 0) return { verdict, needsYou: null };
  const inline = NEEDS_YOU.exec(lines[at]!)![1]!.replace(/\*+$/, "").trim();
  const items = inline ? [inline] : [];
  const nested = /^\s*[-*]\s/.test(lines[at]!);
  for (const l of lines.slice(at + 1)) {
    const bullet = nested ? /^\s{2,}[-*]\s+(.*)$/.exec(l) : /^\s*[-*]\s+(.*)$/.exec(l);
    if (!bullet) break;
    items.push(bullet[1]!.trim());
  }
  return { verdict, needsYou: items.filter((i) => !NOTHING.test(i)) };
}

/** Sections (any heading level, heading included) whose title matches `title`, e.g. Open questions. A match nested in another is not repeated. */
export function sectionsTitled(content: string, title: RegExp): string[] {
  const headings = [...content.matchAll(/^(#{1,6}) (.*)$/gm)];
  const sections: string[] = [];
  let taken = -1;
  headings.forEach((h, i) => {
    if (h.index < taken || !title.test(h[2]!)) return;
    const level = h[1]!.length;
    const end = headings.slice(i + 1).find((n) => n[1]!.length <= level)?.index ?? content.length;
    sections.push(content.slice(h.index, end).trimEnd());
    taken = end;
  });
  return sections;
}

/**
 * Content checks on one artifact, from the rule its workflow declares (P2b `check artifacts`). Pure and
 * deterministic: no tokens, no Markdown model, only the formats the Stage Instructions define.
 */
export function checkArtifact(text: string, rule: ArtifactCheck): string[] {
  const problems: string[] = [];
  if (rule.summary_max_lines !== undefined) {
    const firstSection = /^## .*$/m.exec(text)?.[0].trimEnd();
    const summary = decisionSummary(text);
    if (firstSection !== "## Decision summary") problems.push("does not start with `## Decision summary`");
    if (summary) {
      const lines = summary.split("\n").slice(1).filter((l) => l.trim() !== "").length;
      if (lines === 0) problems.push("`## Decision summary` is empty");
      if (lines > rule.summary_max_lines) problems.push(`\`## Decision summary\` has ${lines} lines (at most ${rule.summary_max_lines})`);
    }
  }
  for (const prefix of rule.ids) {
    const found = [...text.matchAll(new RegExp(`\\b${prefix}-[A-Za-z0-9]*`, "g"))].map((m) => m[0]);
    const malformed = [...new Set(found.filter((id) => !new RegExp(`^${prefix}-\\d{3,}$`).test(id)))];
    if (!found.some((id) => !malformed.includes(id))) problems.push(`has no ${prefix}-nnn ids`);
    if (malformed.length) problems.push(`malformed ${prefix} ids (use ${prefix}-001): ${malformed.join(", ")}`);
  }
  if (rule.decision_lines) {
    const summary = decisionSummary(text);
    const parts = summary ? decisionLines(summary) : { verdict: null, needsYou: null };
    if (parts.verdict === null) problems.push("`## Decision summary` has no `Verdict:` line");
    if (parts.needsYou === null) problems.push("`## Decision summary` has no `Needs you:` line (write `none` when nothing needs the Human)");
  }
  if (rule.min_links !== undefined) {
    const links = new Set(text.match(/https?:\/\/[^\s)>\]"'`]+/g) ?? []).size;
    if (links < rule.min_links) problems.push(`has ${links} source link(s) (at least ${rule.min_links})`);
  }
  return problems;
}

export interface ArtifactProblems {
  stage: string;
  path: string;
  problems: string[];
}

/** Checks the stage's existing outputs that have a rule; missing files are the artifact contract's job. */
export function checkStageArtifacts(root: string, stage: Stage): ArtifactProblems[] {
  return Object.entries(stage.checks ?? {}).flatMap(([p, rule]) => {
    const file = resolveInside(root, p);
    try {
      if (!statSync(file).isFile()) return [];
    } catch {
      return [];
    }
    const problems = checkArtifact(readFileSync(file, "utf8"), rule);
    return problems.length ? [{ stage: stage.id, path: p, problems }] : [];
  });
}

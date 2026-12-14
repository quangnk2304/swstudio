import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { writeFileAtomic } from "../fs/atomic-write.js";
import { STUDIO_DIR } from "../project/index.js";

/** One-time grants written only by the `UserPromptSubmit` hook from the Human's own prompt (D-052, D-062). */
export const GRANTS_DIR = `${STUDIO_DIR}/grants`;

/** Commands only the Human may run; inside Claude Code each needs a grant. `distribute` is `release distribute <platform>` (D-113). */
export const HUMAN_ACTIONS = ["approve", "reject", "reopen", "distribute"] as const;
export type HumanAction = (typeof HUMAN_ACTIONS)[number];

/** A grant older than this is ignored: the Human approves what they just reviewed, not something from yesterday. */
export const GRANT_TTL_MS = 30 * 60 * 1000;

const TARGET = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export const GrantSchema = z.strictObject({
  action: z.enum(HUMAN_ACTIONS),
  target: z.string().regex(TARGET),
  nonce: z.string().min(1),
  session_id: z.string(),
  transcript_path: z.string(),
  prompt: z.string(),
  /** Artifact hashes of the gate's outputs when the Human typed the command; empty for reopen. */
  hashes: z.record(z.string(), z.string()),
  created_at: z.string(),
});
export type Grant = z.infer<typeof GrantSchema>;

export interface HumanCommand {
  action: HumanAction;
  /** Gate (approve, reject) or stage (reopen); undefined when the Human left it out. */
  target: string | undefined;
  /** Text after the target, e.g. a reject reason. */
  rest: string;
}

/**
 * Short forms the Human may type instead of a slash command, from the phone (D-113). The whole message must be
 * exactly one of them, so "không duyệt scope" or a longer sentence never grants anything. A reject needs its reason.
 */
const SHORT_FORMS: { action: HumanAction; words: string; reason: boolean }[] = [
  { action: "approve", words: "duyệt|approve", reason: false },
  { action: "reject", words: "trả lại|reject", reason: true },
  { action: "distribute", words: "gửi build|distribute", reason: false },
];
const shortForm = (words: string, target: string, reason: boolean) =>
  new RegExp(`^\\s*(?:${words})\\s+(${target})${reason ? "\\s+(\\S[\\s\\S]*?)" : ""}\\s*$`, "iu");
const TARGET_PATTERN = "[A-Za-z0-9][A-Za-z0-9._-]*";

/** `/swstudio-approve design` or a short form (`duyệt design`) typed by the Human → { action, target }. Anything else → null. */
export function parseHumanPrompt(prompt: string): HumanCommand | null {
  const m = /^\s*\/swstudio-(approve|reject|reopen|distribute)(?:\s+(\S+))?([\s\S]*)$/.exec(prompt);
  if (m) return { action: m[1] as HumanAction, target: m[2], rest: (m[3] ?? "").trim() };
  const text = prompt.normalize("NFC");
  for (const f of SHORT_FORMS) {
    const s = shortForm(f.words, TARGET_PATTERN, f.reason).exec(text);
    if (s) return { action: f.action, target: s[1], rest: (s[2] ?? "").trim() };
  }
  return null;
}

/**
 * `swstudio approve design` (or `swstudio release distribute ios`) inside a Bash command → { action, target }. Matches
 * every subcommand (`cd x && swstudio approve`), so chaining does not hide it.
 */
export function parseHumanToolCommand(command: string): HumanCommand | null {
  const m = /(?:^|[\s;&|(`$])swstudio\s+(approve|reject|reopen|release\s+distribute)\b(?:[ \t]+([^\s;&|)`-][^\s;&|)`]*))?/.exec(command);
  if (!m) return null;
  return { action: (m[1]!.startsWith("release") ? "distribute" : m[1]) as HumanAction, target: m[2], rest: "" };
}

export function isValidTarget(target: string): boolean {
  return TARGET.test(target);
}

function grantFile(root: string, action: HumanAction, target: string): string {
  if (!isValidTarget(target)) throw new Error(`unsafe grant target: ${target}`);
  return path.join(root, GRANTS_DIR, `${action}-${target}.json`);
}

export function writeGrant(root: string, grant: Omit<Grant, "nonce" | "created_at">, now: Date = new Date()): Grant {
  const full: Grant = { ...grant, nonce: randomUUID(), created_at: now.toISOString() };
  mkdirSync(path.join(root, GRANTS_DIR), { recursive: true });
  writeFileAtomic(grantFile(root, grant.action, grant.target), `${JSON.stringify(full, null, 2)}\n`);
  return full;
}

/** The grant for exactly this action and target, or null when absent or unreadable. */
export function readGrant(root: string, action: HumanAction, target: string): Grant | null {
  if (!isValidTarget(target)) return null;
  const file = grantFile(root, action, target);
  if (!existsSync(file)) return null;
  try {
    const parsed = GrantSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    return parsed.success && parsed.data.action === action && parsed.data.target === target ? parsed.data : null;
  } catch {
    return null;
  }
}

export function deleteGrant(root: string, action: HumanAction, target: string): void {
  if (isValidTarget(target)) rmSync(grantFile(root, action, target), { force: true });
}

export interface GrantCheck {
  hashes: Record<string, string>;
  /** Session running the command, when known (`CLAUDE_CODE_SESSION_ID`). */
  sessionId?: string;
  now?: Date;
}

/** Why `grant` does not allow the command, or null when it does. */
export function grantProblem(grant: Grant | null, check: GrantCheck): string | null {
  if (!grant) return "no grant exists";
  const age = (check.now ?? new Date()).getTime() - Date.parse(grant.created_at);
  if (!(age >= 0 && age <= GRANT_TTL_MS)) return "the grant expired (older than 30 minutes)";
  if (check.sessionId && grant.session_id && check.sessionId !== grant.session_id) return "the grant belongs to another session";
  const keys = new Set([...Object.keys(grant.hashes), ...Object.keys(check.hashes)]);
  const changed = [...keys].filter((k) => grant.hashes[k] !== check.hashes[k]);
  if (changed.length) return `${changed.join(", ")} changed after the Human typed the command`;
  return null;
}

/** Text of the Human's own messages in a transcript (JSONL); tool results and AI messages are left out. */
function humanTexts(line: string): string[] {
  try {
    const entry = JSON.parse(line) as { type?: string; message?: { role?: string; content?: unknown } };
    if (entry.type !== "user" || entry.message?.role !== "user") return [];
    const content = entry.message.content;
    if (typeof content === "string") return [content];
    if (!Array.isArray(content)) return [];
    // A tool result also arrives as a "user" message; only plain text blocks are the Human's words.
    if (content.some((b) => (b as { type?: string })?.type !== "text")) return [];
    return content.map((b) => String((b as { text?: unknown }).text ?? ""));
  } catch {
    return [];
  }
}

/**
 * Layer 3 of D-052: the grant's command must appear in a Human message of its session's transcript.
 * Slash commands are stored either as typed or as `<command-name>/swstudio-approve</command-name>…<command-args>design</command-args>`.
 */
export function transcriptHasCommand(transcriptPath: string, action: HumanAction, target: string | undefined): boolean {
  if (!transcriptPath || !existsSync(transcriptPath)) return false;
  // `target` undefined: the Human typed the command without one (approve the pending gate).
  const typed =
    target === undefined
      ? new RegExp(`/swstudio-${action}(?![A-Za-z0-9-])`)
      : new RegExp(`/swstudio-${action}(?:</command-name>[\\s\\S]*?<command-args>|\\s+)${target.replace(/[.]/g, "\\.")}(?![A-Za-z0-9._-])`);
  // A short form counts only as a whole message naming this exact target (D-113).
  const form = SHORT_FORMS.find((f) => f.action === action);
  const short = form && target !== undefined ? shortForm(form.words, target.replace(/[.]/g, "\\."), form.reason) : null;
  return readFileSync(transcriptPath, "utf8")
    .split("\n")
    .some((line) => humanTexts(line).some((text) => typed.test(text) || (short?.test(text.normalize("NFC")) ?? false)));
}

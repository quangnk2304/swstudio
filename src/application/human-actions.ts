import path from "node:path";
import { inScope, type AgentId } from "../core/agents/index.js";
import { gateIntegrity, gateOutputs, hashArtifacts } from "../core/artifacts/index.js";
import { isStudioError, StudioError } from "../core/errors/index.js";
import {
  deleteGrant,
  grantProblem,
  parseHumanPrompt,
  parseHumanToolCommand,
  readGrant,
  transcriptHasCommand,
  writeGrant,
  type Grant,
  type HumanAction,
} from "../core/grants/index.js";
import { pendingGate } from "../core/gates/index.js";
import { workflowKey } from "../core/project/index.js";
import { computeStatus } from "../core/status/index.js";
import type { AppContext } from "./environment.js";
import { locateProjectRoot, openProject, type OpenProject } from "./open-project.js";
import { AGENTS } from "./agents.js";

/** True when the command runs inside a Claude Code session (its Bash tool sets `CLAUDECODE=1`). */
export const insideClaudeCode = (env: AppContext["env"]): boolean => Boolean(env["CLAUDECODE"]);

type Resolved = { target: string; hashes: Record<string, string> } | { problem: string };

/** The shell command a Human action stands for: `distribute` is `release distribute` (D-113). */
export const humanCommandLine = (action: HumanAction, target: string): string =>
  action === "distribute" ? `swstudio release distribute ${target}` : `swstudio ${action} ${target}`;

/** Hashes a distribute grant is bound to: the approved commands file, so a grant never covers a changed command. */
export function distributeHashes(project: OpenProject): Record<string, string> {
  const rel = project.workflow.spec_files?.commands;
  return rel ? hashArtifacts(project.root, [rel]) : {};
}

/** The gate or stage a Human action applies to, with the hashes the Human reviewed. */
function resolveTarget(project: OpenProject, action: HumanAction, target: string | undefined): Resolved {
  if (action === "distribute") {
    if (!target) return { problem: "name the platform to distribute" };
    return { target, hashes: distributeHashes(project) };
  }
  if (action === "reopen") {
    if (!target) return { problem: "name the stage to reopen" };
    return project.workflow.stages.some((s) => s.id === target) ? { target, hashes: {} } : { problem: `there is no stage "${target}"` };
  }
  const gate = target ?? (action === "approve" ? (gateIntegrity(project.root, project.workflow, project.state).stale[0]?.gate ?? pendingGate(project.state)) : null);
  if (!gate) return { problem: action === "approve" ? "no gate is waiting for approval" : "name the gate" };
  const stage = project.workflow.stages.find((s) => s.gate?.id === gate);
  if (!stage) return { problem: `there is no gate "${gate}"` };
  return { target: gate, hashes: hashArtifacts(project.root, gateOutputs(project.workflow, stage)) };
}

/**
 * Called by approve (and later reject/reopen) before acting. Outside Claude Code the Human runs the
 * command and nothing is needed. Inside, a matching one-time grant must exist; it is returned so the
 * caller deletes it after acting (one grant, one use).
 */
export function requireHumanGrant(ctx: AppContext, root: string, action: HumanAction, target: string, hashes: Record<string, string>): Grant | null {
  if (!insideClaudeCode(ctx.env)) return null;
  const grant = readGrant(root, action, target);
  let problem = grantProblem(grant, { hashes, sessionId: ctx.env["CLAUDE_CODE_SESSION_ID"] });
  if (!problem && !transcriptHasCommand(grant!.transcript_path, action, parseHumanPrompt(grant!.prompt)?.target)) {
    problem = "the command is not among the Human's own messages in that session";
  }
  if (problem) {
    throw new StudioError("HumanOnly", {
      what: `\`${humanCommandLine(action, target)}\` needs the Human.`,
      why: `It runs inside Claude Code and ${problem}. Only the Human approves, rejects, reopens or sends a build out (D-052, D-113).`,
      next: `The Human types \`/swstudio-${action} ${target}\`${action === "reopen" ? "" : ` (or \`${action === "approve" ? "duyệt" : action === "reject" ? "trả lại" : "gửi build"} ${target}${action === "reject" ? " <reason>" : ""}\`)`} in this session, or runs \`${humanCommandLine(action, target)}\` in their own terminal.`,
    });
  }
  return grant;
}

export const consumeGrant = (root: string, grant: Grant | null): void => {
  if (grant) deleteGrant(root, grant.action, grant.target);
};

export const HOOK_EVENTS = ["session-start", "user-prompt-submit", "pre-tool-use", "write-scope"] as const;
export type HookEvent = (typeof HOOK_EVENTS)[number];

/** The fields of Claude Code's hook input the studio reads. */
export interface HookInput {
  session_id?: string;
  agent_type?: string;
  tool_name?: string;
  transcript_path?: string;
  cwd?: string;
  prompt?: string;
  tool_input?: { command?: unknown; file_path?: unknown; notebook_path?: unknown; [key: string]: unknown };
}

/** JSON printed to Claude Code (its hook output format), or null for no output. */
export type HookOutput = { hookSpecificOutput: Record<string, unknown> } | null;

function tryOpen(ctx: AppContext): OpenProject | null {
  try {
    return openProject(ctx);
  } catch (error) {
    if (isStudioError(error)) return null;
    throw error;
  }
}

const context = (event: string, text: string): HookOutput => ({ hookSpecificOutput: { hookEventName: event, additionalContext: text } });

function sessionStart(project: OpenProject): HookOutput {
  const s = computeStatus(project.root, project.meta, project.workflow, project.state, project.change);
  const gate = s.staleGates[0] ? `, gate ${s.staleGates[0].gate} is stale` : s.pendingGate ? `, gate ${s.pendingGate} waits for the Human` : "";
  return context(
    "SessionStart",
    `swstudio: project "${s.project.name}" (${workflowKey(project.meta.workflow)}), stage ${s.stage.id} ${s.stage.position}/${s.stage.total}, ${s.status}${gate}. Use skill swstudio-stage, or run \`swstudio prompt\` for the stage's Prompt Package.`,
  );
}

/** Turns `/swstudio-approve <gate>` (or a short form such as `duyệt <gate>`, D-113) typed by the Human into a one-time grant (layer 1 of D-052). */
function userPromptSubmit(project: OpenProject, input: HookInput): HookOutput {
  const command = parseHumanPrompt(input.prompt ?? "");
  if (!command) return null;
  const resolved = resolveTarget(project, command.action, command.target);
  if ("problem" in resolved) return context("UserPromptSubmit", `swstudio: no grant recorded: ${resolved.problem}. Tell the Human; do not run \`${humanCommandLine(command.action, command.target ?? "").trim()}\`.`);
  writeGrant(project.root, {
    action: command.action,
    target: resolved.target,
    session_id: input.session_id ?? "",
    transcript_path: input.transcript_path ?? "",
    prompt: input.prompt ?? "",
    hashes: resolved.hashes,
  });
  const line = humanCommandLine(command.action, resolved.target);
  const run = command.action === "reject" ? `${line} --reason "<the Human's reason>"` : line;
  const reason = command.action === "reject" && command.rest ? ` The Human's reason: ${JSON.stringify(command.rest)}.` : "";
  return context("UserPromptSubmit", `swstudio: the Human granted one \`${line}\`. Run \`${run}\` once, on its own, and report the result.${reason}`);
}

const decision = (allow: boolean, reason: string): HookOutput => ({
  hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: allow ? "allow" : "deny", permissionDecisionReason: reason },
});

/** Blocks approve/reject/reopen without a matching grant; fails closed. */
function preToolUse(ctx: AppContext, input: HookInput): HookOutput {
  const command = parseHumanToolCommand(typeof input.tool_input?.command === "string" ? input.tool_input.command : "");
  if (!command) return null;
  const deny = (why: string) => decision(false, `Only the Human can run \`${humanCommandLine(command.action, command.target ?? "").trim()}\`: ${why}. Ask the Human to type \`/swstudio-${command.action}${command.target ? ` ${command.target}` : ""}\`.`);
  try {
    const project = tryOpen(ctx);
    if (!project) return null;
    const resolved = resolveTarget(project, command.action, command.target);
    if ("problem" in resolved) return deny(resolved.problem);
    const problem = grantProblem(readGrant(project.root, command.action, resolved.target), { hashes: resolved.hashes, sessionId: input.session_id });
    return problem ? deny(problem) : decision(true, `One-time grant typed by the Human for \`${humanCommandLine(command.action, resolved.target)}\`.`);
  } catch (error) {
    return deny(`the grant could not be checked (${error instanceof Error ? error.message : String(error)})`);
  }
}

/**
 * An agent's write scope (UPGRADE_PLAN §5, D-069, D-080), from the `PreToolUse` hook in the project settings: Edit and Write
 * only inside the agent's paths. Fails closed. Shell writes are not covered (the P4 sandbox is).
 */
function writeScope(ctx: AppContext, input: HookInput, named: string | undefined): HookOutput {
  // The agent comes from the hook input (`agent_type: "swstudio-<id>"`); the main session and other agents are not limited.
  const agent = named ?? (input.agent_type?.startsWith("swstudio-") ? input.agent_type.slice("swstudio-".length) : undefined);
  if (!agent) return null;
  const deny = (why: string) => decision(false, `swstudio-${agent ?? "?"} may not write here: ${why}.`);
  const def = (AGENTS as Record<string, (typeof AGENTS)[AgentId] | undefined>)[agent ?? ""];
  if (!def) return deny("unknown agent");
  if (!def.scope) return null;
  const raw = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
  if (typeof raw !== "string" || !raw) return deny("no file path in the tool call");
  try {
    const root = locateProjectRoot(ctx);
    const rel = path.relative(root, path.resolve(ctx.cwd, raw)).split(path.sep).join("/");
    if (rel.startsWith("../") || path.isAbsolute(rel)) return deny(`${raw} is outside the project`);
    return inScope(def.scope, rel) ? null : deny(`${rel} is outside its files (${def.scope.allow.join(", ")})`);
  } catch (error) {
    return deny(`the path could not be checked (${error instanceof Error ? error.message : String(error)})`);
  }
}

/** Hook input that is not JSON: say nothing (approve still checks its grant itself), except that a write scope fails closed. */
export function unreadableHookInput(event: HookEvent): HookOutput {
  return event === "write-scope" ? decision(false, "swstudio: the hook input could not be read, so the write scope could not be checked.") : null;
}

/** `swstudio hook <event> [agent]`: the studio's Claude Code hooks. Never throws for a hook that only informs. */
export function runHook(ctx: AppContext, event: HookEvent, input: HookInput, agent?: string): HookOutput {
  const here = { ...ctx, cwd: input.cwd || ctx.cwd };
  if (event === "pre-tool-use") return preToolUse(here, input);
  if (event === "write-scope") return writeScope(here, input, agent);
  try {
    const project = tryOpen(here);
    if (!project) return null;
    return event === "session-start" ? sessionStart(project) : userPromptSubmit(project, input);
  } catch {
    // A failing hook must never block the Human's session; the grant is simply not written.
    return null;
  }
}

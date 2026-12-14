import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BLOCK_BEGIN } from "../../src/core/claude/index.js";
import { studio, type Studio } from "../helpers/studio.js";
import { tempDir, writeFile } from "../helpers/tmp.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

const CLAUDE = { CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: "s1" };
const STARTERS = path.join(REPO_WORKFLOWS, "software/2.0.0/starters");
const json = (root: string, rel: string) => JSON.parse(readFileSync(path.join(root, rel), "utf8"));

/** abc project waiting at gate b-review. */
async function atGate(s: Studio = studio()) {
  expect((await s.run(["new", "-w", "abc@1.0.0", "-n", "Demo", "-i", "brief=Brief"])).code).toBe(0);
  const root = s.project("demo");
  const run = (argv: string[], opts: { env?: Record<string, string>; stdin?: string } = {}) => s.run(argv, { cwd: root, ...opts });
  await run(["next"]);
  writeFile(root, "out/b.md", "B");
  expect((await run(["next"])).stdout).toContain("waiting for Human approval");
  return { s, root, run };
}

/** A transcript holding `text` as a Human message (or as a tool result). */
function transcript(text: string, asToolResult = false): string {
  const content = asToolResult ? [{ type: "tool_result", tool_use_id: "t", content: text }] : text;
  return writeFile(tempDir(), "t.jsonl", `${JSON.stringify({ type: "user", message: { role: "user", content } })}\n`);
}

const hook = (run: Awaited<ReturnType<typeof atGate>>["run"], event: string, input: Record<string, unknown>) =>
  run(["hook", event], { stdin: JSON.stringify(input) }).then((r) => (r.stdout ? JSON.parse(r.stdout) : null));

describe("Claude layer for projects", () => {
  it("`new` generates the Claude config, .env.example and ignores secrets, all in the first commit", async () => {
    const s = studio();
    await s.run(["new", "-w", "abc@1.0.0", "-n", "Demo", "-i", "brief=Brief"]);
    const root = s.project("demo");
    const md = readFileSync(path.join(root, "CLAUDE.md"), "utf8");
    expect(md.startsWith(BLOCK_BEGIN)).toBe(true);
    expect(md.split("\n").length).toBeLessThanOrEqual(42); // block ≤ 40 lines + markers
    const settings = json(root, ".claude/settings.json");
    expect(settings.permissions.allow).toContain("Bash(swstudio next*)");
    expect(settings.permissions.deny).toContain("Bash(swstudio hook*)");
    expect(JSON.stringify(settings.permissions)).not.toContain("swstudio approve");
    expect(Object.keys(settings.hooks)).toEqual(["SessionStart", "UserPromptSubmit", "PreToolUse"]);
    expect(readdirSync(path.join(root, ".claude/commands")).sort()).toEqual(["swstudio-approve.md", "swstudio-distribute.md", "swstudio-reject.md", "swstudio-reopen.md", "swstudio-status.md"]);
    expect(readFileSync(path.join(root, ".claude/commands/swstudio-approve.md"), "utf8")).toContain("disable-model-invocation: true");
    expect(existsSync(path.join(root, ".claude/skills/swstudio-stage/SKILL.md"))).toBe(true);
    expect(json(root, ".mcp.json").mcpServers.context7).toBeDefined();
    expect(existsSync(path.join(root, ".env.example"))).toBe(true);
    expect(readFileSync(path.join(root, ".gitignore"), "utf8")).toContain(".swstudio/grants/\n.swstudio/checks/\n.swstudio/run.json\n.env*\n!.env.example\n");
    expect(execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8" })).toBe("");
    expect((await s.run(["claude", "sync", "--check"], { cwd: root })).stdout).toBe("Claude config is in sync.\n");
  });

  it("merging the Flutter and iOS starters keeps every hook and permission of both", async () => {
    const s = studio();
    await s.run(["new", "-w", "abc@1.0.0", "-n", "Demo", "-i", "brief=Brief"]);
    const root = s.project("demo");
    for (const starter of ["flutter", "ios-native"]) {
      const r = await s.run(["claude", "sync", "--from", path.join(STARTERS, starter)], { cwd: root });
      expect(r.code).toBe(0);
    }
    const settings = json(root, ".claude/settings.json");
    for (const starter of ["flutter", "ios-native"]) {
      const theirs = json(path.join(STARTERS, starter), ".claude/settings.json");
      for (const key of ["allow", "ask", "deny"]) for (const rule of theirs.permissions[key] ?? []) expect(settings.permissions[key]).toContain(rule);
      for (const [event, groups] of Object.entries(theirs.hooks as Record<string, unknown[]>)) {
        for (const g of groups) expect(settings.hooks[event]).toContainEqual(g);
      }
      expect(readFileSync(path.join(root, "CLAUDE.md"), "utf8")).toContain(readFileSync(path.join(STARTERS, starter, "CLAUDE.md"), "utf8").trim());
    }
    expect(settings.hooks.SessionStart[0].hooks[0].command).toBe("swstudio hook session-start");
    expect(json(root, ".mcp.json").mcpServers).toHaveProperty("dart");
    expect(existsSync(path.join(root, ".claude/hooks/guard-bash.sh"))).toBe(true);
    expect(existsSync(path.join(root, ".claude/skills/add-flag/SKILL.md"))).toBe(true);
    // A second sync changes nothing.
    expect((await s.run(["claude", "sync", "--from", path.join(STARTERS, "flutter")], { cwd: root })).stdout).toBe("Claude config is in sync.\n");
  });

  it("the PreToolUse hook blocks approve without a grant", async () => {
    const { run } = await atGate();
    const out = await hook(run, "pre-tool-use", { session_id: "s1", tool_input: { command: "swstudio approve b-review" } });
    expect(out.hookSpecificOutput).toMatchObject({ permissionDecision: "deny" });
    expect(out.hookSpecificOutput.permissionDecisionReason).toContain("/swstudio-approve b-review");
    expect(await hook(run, "pre-tool-use", { tool_input: { command: "swstudio status" } })).toBeNull();
  });

  it("approve inside Claude Code needs a grant; one grant allows exactly one approve of that gate", async () => {
    const { root, run } = await atGate();
    let r = await run(["approve"], { env: CLAUDE });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("Error [HumanOnly]");

    const prompt = "/swstudio-approve b-review";
    const t = transcript("<command-name>/swstudio-approve</command-name>\n<command-args>b-review</command-args>");
    const granted = await hook(run, "user-prompt-submit", { session_id: "s1", transcript_path: t, prompt });
    expect(granted.hookSpecificOutput.additionalContext).toContain("granted one `swstudio approve b-review`");
    expect(existsSync(path.join(root, ".swstudio/grants/approve-b-review.json"))).toBe(true);

    const allowed = await hook(run, "pre-tool-use", { session_id: "s1", tool_input: { command: "swstudio approve b-review" } });
    expect(allowed.hookSpecificOutput.permissionDecision).toBe("allow");
    expect((await run(["approve", "b-review"], { env: { ...CLAUDE, CLAUDE_CODE_SESSION_ID: "other" } })).stderr).toContain("another session");

    r = await run(["approve", "b-review"], { env: CLAUDE });
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("Approved gate b-review.");
    expect(existsSync(path.join(root, ".swstudio/grants/approve-b-review.json"))).toBe(false);

    // The grant is used up: re-approving the gate after a change needs a new one.
    writeFile(root, "out/b.md", "B2");
    r = await run(["approve", "b-review"], { env: CLAUDE });
    expect(r.stderr).toContain("Error [HumanOnly]");
    // Outside Claude Code the Human approves directly.
    expect((await run(["approve", "b-review"])).code).toBe(0);
  });

  it("a short form typed by the Human grants the same one command (D-113)", async () => {
    const { run } = await atGate();
    const prompt = "duyệt b-review";
    const granted = await hook(run, "user-prompt-submit", { session_id: "s1", transcript_path: transcript(prompt), prompt });
    expect(granted.hookSpecificOutput.additionalContext).toContain("Run `swstudio approve b-review` once");
    const r = await run(["approve", "b-review"], { env: CLAUDE });
    expect(r.code, r.stderr).toBe(0);
    // A sentence that only mentions approving grants nothing.
    expect(await hook(run, "user-prompt-submit", { session_id: "s1", transcript_path: transcript("đừng duyệt b-review"), prompt: "đừng duyệt b-review" })).toBeNull();
  });

  it("a grant is refused when the artifacts changed or the command is not a Human message", async () => {
    const { root, run } = await atGate();
    const prompt = "/swstudio-approve b-review";
    await hook(run, "user-prompt-submit", { session_id: "s1", transcript_path: transcript(prompt), prompt });
    writeFile(root, "out/b.md", "changed after review");
    let r = await run(["approve"], { env: CLAUDE });
    expect(r.stderr).toContain("out/b.md changed");

    // An agent echoing the command into a tool result does not make it the Human's.
    await hook(run, "user-prompt-submit", { session_id: "s1", transcript_path: transcript(prompt, true), prompt });
    r = await run(["approve"], { env: CLAUDE });
    expect(r.stderr).toContain("not among the Human's own messages");
  });

  it("SessionStart injects a short status; work prints the Desktop deep link", async () => {
    const { root, run } = await atGate();
    const out = await hook(run, "session-start", { cwd: root });
    expect(out.hookSpecificOutput.additionalContext).toContain("stage b 2/3, WAITING_FOR_HUMAN, gate b-review waits for the Human");
    const r = await run(["work"]);
    expect(r.stdout).toContain(`claude://code/new?q=${encodeURIComponent("Use skill `swstudio-stage` for stage `b`.")}&folder=${encodeURIComponent(root)}`);
    expect((await run(["work", "--terminal"])).stdout).toContain('claude "Use skill `swstudio-stage` for stage `b`."');
  });

  it("doctor reports checks and setup creates a config only when missing", async () => {
    const s = studio();
    const r = await s.run(["doctor"]);
    expect(r.stdout).toContain("✓ config");
    expect(r.stdout).toMatch(/claude-code/);
    const env = { SWSTUDIO_CONFIG: path.join(s.home, "new", "config.yaml") };
    const missing = await s.run(["setup"], { env });
    expect(missing.stderr).toContain("Error [InputInvalid]");
    const created = await s.run(["setup", "--projects-root", s.projectsRoot], { env });
    expect(created.stdout).toContain("Created config");
    expect(readFileSync(env.SWSTUDIO_CONFIG, "utf8")).toContain(`projects_root: ${s.projectsRoot}`);
    expect((await s.run(["setup"], { env })).stdout).toContain("Using config");
  });
});

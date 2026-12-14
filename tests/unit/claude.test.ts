import { describe, expect, it } from "vitest";
import { BLOCK_BEGIN, BLOCK_END, mergeClaudeMd, mergeMcp, mergeSettings } from "../../src/core/claude/index.js";
import { tempDir, writeFile } from "../helpers/tmp.js";
import { grantProblem, parseHumanPrompt, parseHumanToolCommand, transcriptHasCommand, type Grant } from "../../src/core/grants/index.js";

describe("Claude config merges", () => {
  it("unions permissions, appends hook groups once and keeps existing keys", () => {
    const merged = mergeSettings(
      { permissions: { allow: ["A"], deny: ["D"], defaultMode: "plan" }, hooks: { Stop: [{ hooks: [{ command: "x" }] }] }, model: "opus" },
      { permissions: { allow: ["A", "B"], defaultMode: "acceptEdits" }, hooks: { Stop: [{ hooks: [{ command: "x" }] }, { hooks: [{ command: "y" }] }], SessionStart: [{ hooks: [] }] }, model: "other", $schema: "s" },
    );
    expect(merged).toEqual({
      permissions: { allow: ["A", "B"], deny: ["D"], defaultMode: "plan" },
      hooks: { Stop: [{ hooks: [{ command: "x" }] }, { hooks: [{ command: "y" }] }], SessionStart: [{ hooks: [] }] },
      model: "opus",
      $schema: "s",
    });
  });

  it("adds MCP servers by name without replacing existing ones", () => {
    expect(mergeMcp({ mcpServers: { a: { url: "mine" } } }, { mcpServers: { a: { url: "theirs" }, b: { url: "b" } } })).toEqual({
      mcpServers: { a: { url: "mine" }, b: { url: "b" } },
    });
  });

  it("replaces the studio block in place, keeps the rest, appends extra once", () => {
    const first = mergeClaudeMd("# Mine\n", "rules v1", "# Starter\nuse melos");
    expect(first.startsWith(`${BLOCK_BEGIN}\nrules v1\n${BLOCK_END}`)).toBe(true);
    expect(first).toContain("# Mine");
    expect(first).toContain("# Starter\nuse melos");
    const second = mergeClaudeMd(first, "rules v2", "# Starter\nuse melos");
    expect(second).toContain("rules v2");
    expect(second).not.toContain("rules v1");
    expect(second.split("use melos").length).toBe(2);
  });
});

describe("Human commands and grants", () => {
  it("parses typed slash commands and tool commands", () => {
    expect(parseHumanPrompt("/swstudio-approve design")).toEqual({ action: "approve", target: "design", rest: "" });
    expect(parseHumanPrompt("/swstudio-reject design too vague")).toEqual({ action: "reject", target: "design", rest: "too vague" });
    expect(parseHumanPrompt("/swstudio-approve")).toEqual({ action: "approve", target: undefined, rest: "" });
    expect(parseHumanPrompt("please /swstudio-approve x")).toBeNull();
    expect(parseHumanToolCommand("cd x && swstudio approve b-review")).toMatchObject({ action: "approve", target: "b-review" });
    expect(parseHumanToolCommand("swstudio approve")).toMatchObject({ action: "approve", target: undefined });
    expect(parseHumanToolCommand("swstudio approve --help")).toMatchObject({ target: undefined });
    expect(parseHumanToolCommand("swstudio status")).toBeNull();
    expect(parseHumanToolCommand("swstudio release distribute ios")).toMatchObject({ action: "distribute", target: "ios" });
    expect(parseHumanToolCommand("swstudio release prepare")).toBeNull();
  });

  it("takes short forms only as a whole message (D-113)", () => {
    expect(parseHumanPrompt("duyệt scope")).toEqual({ action: "approve", target: "scope", rest: "" });
    expect(parseHumanPrompt("  Duyệt scope \n")).toMatchObject({ action: "approve", target: "scope" });
    expect(parseHumanPrompt("duyệt scope".normalize("NFD"))).toMatchObject({ action: "approve", target: "scope" });
    expect(parseHumanPrompt("approve spec")).toMatchObject({ action: "approve", target: "spec" });
    expect(parseHumanPrompt("trả lại scope thiếu bộ lọc")).toEqual({ action: "reject", target: "scope", rest: "thiếu bộ lọc" });
    expect(parseHumanPrompt("gửi build ios")).toEqual({ action: "distribute", target: "ios", rest: "" });
    for (const no of ["không duyệt scope", "duyệt scope nhé", "duyệt", "trả lại scope", "ok duyệt scope", "duyệt ../x"]) expect(parseHumanPrompt(no), no).toBeNull();
  });

  it("finds a short form in the transcript only for the exact target", () => {
    const t = (text: string) => writeFile(tempDir(), "t.jsonl", `${JSON.stringify({ type: "user", message: { role: "user", content: text } })}\n`);
    expect(transcriptHasCommand(t("duyệt scope"), "approve", "scope")).toBe(true);
    expect(transcriptHasCommand(t("duyệt scope-2"), "approve", "scope")).toBe(false);
    expect(transcriptHasCommand(t("không duyệt scope"), "approve", "scope")).toBe(false);
    expect(transcriptHasCommand(t("trả lại spec thiếu M2"), "reject", "spec")).toBe(true);
    expect(transcriptHasCommand(t("gửi build ios"), "distribute", "ios")).toBe(true);
  });

  it("a grant is valid only for its session, unchanged hashes and 30 minutes", () => {
    const now = new Date("2026-11-01T10:00:00Z");
    const grant: Grant = { action: "approve", target: "g", nonce: "n", session_id: "s1", transcript_path: "", prompt: "/swstudio-approve g", hashes: { "a.md": "h1" }, created_at: now.toISOString() };
    expect(grantProblem(grant, { hashes: { "a.md": "h1" }, sessionId: "s1", now })).toBeNull();
    expect(grantProblem(null, { hashes: {} })).toBe("no grant exists");
    expect(grantProblem(grant, { hashes: { "a.md": "h2" }, now })).toContain("a.md changed");
    expect(grantProblem(grant, { hashes: { "a.md": "h1" }, sessionId: "s2", now })).toContain("another session");
    expect(grantProblem(grant, { hashes: { "a.md": "h1" }, now: new Date(now.getTime() + 31 * 60 * 1000) })).toContain("expired");
  });
});

describe("eject reverses the merge", async () => {
  const { mergeClaudeMd, mergeMcp, mergeSettings, removeClaudeBlock, removeMcp, removeSettings } = await import("../../src/core/claude/index.js");
  const studio = { $schema: "s", permissions: { defaultMode: "acceptEdits", allow: ["Bash(swstudio status*)"] }, hooks: { SessionStart: [{ hooks: [{ command: "x" }] }] } };

  it("removes only what the studio added", () => {
    const own = { model: "opus", permissions: { allow: ["Bash(npm*)"] }, hooks: { Stop: [{ hooks: [{ command: "y" }] }] } };
    expect(removeSettings(mergeSettings(own, studio), studio)).toEqual(own);
    expect(removeSettings(mergeSettings({}, studio), studio)).toEqual({});
    const mcp = { mcpServers: { context7: { url: "u" } } };
    expect(removeMcp(mergeMcp({ mcpServers: { mine: { url: "m" } } }, mcp), mcp)).toEqual({ mcpServers: { mine: { url: "m" } } });
    expect(removeClaudeBlock(mergeClaudeMd("# Ours\n", "studio rules"))).toBe("# Ours\n");
    expect(removeClaudeBlock(mergeClaudeMd("", "studio rules"))).toBe("");
  });
});

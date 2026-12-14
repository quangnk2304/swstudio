import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { AGENT_IDS, globMatch, inScope } from "../../src/core/agents/index.js";
import { loadRegistry, resolveWorkflow } from "../../src/core/registry/index.js";
import { ManifestSchema } from "../../src/core/workflow/schema.js";
import { studio } from "../helpers/studio.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

const frontmatter = (text: string) => parse(text.split("---")[1]!) as Record<string, unknown>;

async function project() {
  const s = studio([REPO_WORKFLOWS]);
  expect((await s.run(["new", "-n", "Team", "-i", "idea=x"])).code).toBe(0);
  const root = s.project("team");
  const hook = (agent: string | undefined, filePath: unknown, raw?: string) =>
    // As Claude Code calls it from the project settings: the agent comes from the hook input's agent_type.
    s.run(["hook", "write-scope"], { cwd: root, stdin: raw ?? JSON.stringify({ cwd: root, ...(agent ? { agent_type: agent } : {}), tool_input: { file_path: filePath } }) }).then((r) => (r.stdout ? JSON.parse(r.stdout) : null));
  return { s, root, hook };
}

describe("agent team", () => {
  it("globs match within and across path segments", () => {
    expect(globMatch("docs/product/**", "docs/product/research.md")).toBe(true);
    expect(globMatch("docs/product/**", "docs/spec/x.md")).toBe(false);
    expect(globMatch("docs/changes/*/research.md", "docs/changes/ch-001/research.md")).toBe(true);
    expect(globMatch("docs/changes/*/research.md", "docs/changes/a/b/research.md")).toBe(false);
    expect(inScope({ allow: ["docs/spec/**"], deny: ["docs/spec/design/**"] }, "docs/spec/design/tokens.json")).toBe(false);
  });

  it("`new` writes nine agents on one model, with write-scope hooks and pinned MCP servers, and the coordinator skill", async () => {
    const { root } = await project();
    const files = readdirSync(path.join(root, ".claude/agents")).sort();
    expect(files).toEqual(AGENT_IDS.map((id) => `swstudio-${id}.md`).sort());
    for (const file of files) {
      const fm = frontmatter(readFileSync(path.join(root, ".claude/agents", file), "utf8"));
      expect(fm).toMatchObject({ name: file.replace(/\.md$/, ""), model: "opus" });
      expect(String(fm["description"]).length).toBeLessThan(260);
    }
    const researcher = frontmatter(readFileSync(path.join(root, ".claude/agents/swstudio-researcher.md"), "utf8"));
    expect(researcher["tools"]).not.toContain("Bash");
    expect(researcher["hooks"]).toBeUndefined();
    expect(JSON.parse(readFileSync(path.join(root, ".claude/settings.json"), "utf8")).hooks.PreToolUse).toContainEqual({ matcher: "Edit|Write|MultiEdit|NotebookEdit", hooks: [{ type: "command", command: "swstudio hook write-scope", timeout: 10 }] });
    const qa = frontmatter(readFileSync(path.join(root, ".claude/agents/swstudio-qa.md"), "utf8"));
    expect(qa["mcpServers"]).toEqual([{ playwright: { type: "stdio", command: "npx", args: ["-y", "@playwright/mcp@0.0.83"] } }]);
    expect(frontmatter(readFileSync(path.join(root, ".claude/agents/swstudio-architect.md"), "utf8"))["mcpServers"]).toEqual(["context7"]);
    expect(frontmatter(readFileSync(path.join(root, ".claude/agents/swstudio-implementer.md"), "utf8"))["hooks"]).toBeUndefined();
    expect(readFileSync(path.join(root, ".claude/agents/swstudio-reviewer.md"), "utf8")).toContain("**Pass 1, spec.**");
    expect(readFileSync(path.join(root, ".claude/skills/swstudio-run/SKILL.md"), "utf8")).toContain("you never approve, reject or reopen");
  });

  it("the write-scope hook keeps each agent to its files and fails closed", async () => {
    const { root, hook } = await project();
    const denied = (r: { hookSpecificOutput?: { permissionDecision?: string } } | null) => r?.hookSpecificOutput?.permissionDecision === "deny";
    expect(await hook("swstudio-architect", "docs/spec/architecture.md")).toBeNull();
    expect(await hook("swstudio-architect", path.join(root, "docs/spec/architecture.md"))).toBeNull();
    expect(denied(await hook("swstudio-architect", "docs/spec/requirements.md"))).toBe(true);
    expect(denied(await hook("swstudio-researcher", "src/main.ts"))).toBe(true);
    expect(denied(await hook("swstudio-researcher", "docs/spec/hook-test.md"))).toBe(true); // what a real session let through (D-080)
    expect(denied(await hook("swstudio-researcher", "../outside.md"))).toBe(true);
    expect(denied(await hook("swstudio-ghost", "docs/product/x.md"))).toBe(true);
    expect(denied(await hook("swstudio-product", undefined))).toBe(true);
    expect(denied(await hook("swstudio-product", "x", "not json"))).toBe(true);
    expect(await hook("swstudio-implementer", "src/main.ts")).toBeNull();
    // The main session and agents that are not the studio's are not limited.
    expect(await hook(undefined, "src/main.ts")).toBeNull();
    expect(await hook("general-purpose", "src/main.ts")).toBeNull();
  });

  it("every stage but the Human's names its agent, and prompt and explain show it", async () => {
    const registry = loadRegistry([REPO_WORKFLOWS]);
    for (const key of ["software", "software-change", "software-hotfix"]) {
      const wf = resolveWorkflow(registry, { id: key, version: "2.0.0" });
      expect(wf.stages.filter((s) => !s.agent).map((s) => s.id), key).toEqual(key === "software" ? ["idea"] : []);
    }
    const { s, root } = await project();
    await s.run(["next"], { cwd: root });
    expect((await s.run(["prompt"], { cwd: root })).stdout).toContain("- Agent: `researcher` (model opus); in Claude Code, the subagent `swstudio-researcher`");
    expect((await s.run(["prompt", "idea"], { cwd: root })).stderr).toContain("InstructionMissing");
  });

  it("an unknown agent makes the manifest invalid", () => {
    const text = readFileSync(path.join(REPO_WORKFLOWS, "software-hotfix/2.0.0/workflow.yaml"), "utf8").replace("agent: reviewer", "agent: ghost");
    const result = ManifestSchema.safeParse(parse(text));
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain("agent");
  });
});

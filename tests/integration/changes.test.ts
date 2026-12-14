import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { loadRegistry, resolveWorkflow } from "../../src/core/registry/index.js";
import { validArtifact } from "../helpers/fixtures.js";
import { studio } from "../helpers/studio.js";
import { writeFile } from "../helpers/tmp.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

const registry = loadRegistry([REPO_WORKFLOWS]);
const product = resolveWorkflow(registry, { id: "software", version: "2.0.0" });

/** A software@2.0.0 project walked to its approved release (the last stage, ship). */
async function released() {
  const s = studio([REPO_WORKFLOWS]);
  expect((await s.run(["new", "-n", "Cafe Spot", "-i", "idea=Quiet cafes"])).code).toBe(0);
  const root = s.project("cafe-spot");
  const run = (argv: string[], env?: Record<string, string>) => s.run(argv, { cwd: root, env });
  for (const stage of product.stages) {
    for (const output of stage.outputs) writeFile(root, output, validArtifact(stage.id));
    expect((await run(["next"])).code).toBe(0);
    if (stage.gate) expect((await run(["approve"])).code).toBe(0);
  }
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, env: s.env as NodeJS.ProcessEnv, encoding: "utf8" }).trim();
  return { s, root, run, git };
}

/** Walks the active change to its end, writing every output. */
async function finish(root: string, run: (argv: string[]) => Promise<{ code: number; stdout: string; stderr: string }>, id: string, workflow: string) {
  const wf = resolveWorkflow(registry, { id: workflow, version: "2.0.0" });
  for (const stage of wf.stages) {
    for (const output of stage.outputs) writeFile(root, output.replace("{change}", id), validArtifact(stage.id));
    const next = await run(["next"]);
    expect(next.code, next.stderr).toBe(0);
    if (stage.gate) expect((await run(["approve"])).code).toBe(0);
  }
}

describe("changes after release", () => {
  it("are refused before the release, and change workflows cannot start a project", async () => {
    const s = studio([REPO_WORKFLOWS]);
    expect((await s.run(["new", "-w", "software-change@2.0.0", "-n", "X"])).stderr).toContain("runs changes of a released product");
    expect((await s.run(["new", "-n", "Early", "-i", "idea=x"])).code).toBe(0);
    const r = await s.run(["change", "new", "Dark mode"], { cwd: s.project("early") });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("The product is not released yet.");
  });

  it("open on their own branch from the release tag, run to their release, then the next starts from the newest release", async () => {
    const { root, run, git } = await released();
    expect((await run(["change", "new", "Dark mode", "--profile", "huge"])).stderr).toContain('Unknown change profile "huge"');

    const opened = await run(["change", "new", "Dark mode"]);
    expect(opened.code, opened.stderr).toBe(0);
    expect(opened.stdout).toContain("Opened change ch-001 (software-change@2.0.0) on swstudio/ch-001.");
    expect(opened.stdout).toContain("Change:    ch-001 — Dark mode (feature)");
    expect(git("branch", "--show-current")).toBe("swstudio/ch-001");
    expect(parse(readFileSync(path.join(root, ".swstudio/changes/ch-001/change.yaml"), "utf8"))).toMatchObject({ base: "gate/product/release-1", change: { profile: "feature" } });
    expect(git("status", "--porcelain")).toBe("");
    expect((await run(["change", "new", "Another"])).stderr).toContain("Change ch-001 is still in progress.");

    const prompt = (await run(["prompt"])).stdout;
    expect(prompt).toContain("- Change: Dark mode (`ch-001`, profile feature)");
    expect(prompt).toContain("- `docs/changes/ch-001/scope.md`");
    expect((await run(["--product", "status"])).stdout).toContain("Stage:     ship");
    expect((await run(["change", "list"])).stdout).toBe("* ch-001  Dark mode  [feature]  scope, READY\n\nBacklog: empty.\n");

    await finish(root, run, "ch-001", "software-change");
    expect((await run(["change", "list"])).stdout).toBe("  ch-001  Dark mode  [feature]  closed\n\nBacklog: empty.\n");
    expect((await run(["status"])).stdout).not.toContain("Change:");
    expect(git("tag", "-l", "gate/ch-001/*").split("\n")).toContain("gate/ch-001/release-1");
    expect(readFileSync(path.join(root, ".swstudio/history.jsonl"), "utf8")).toContain('"event":"CHANGE_OPENED","title":"Dark mode"');

    const hotfix = await run(["change", "new", "Crash on start", "--profile", "hotfix"]);
    expect(hotfix.code, hotfix.stderr).toBe(0);
    expect(hotfix.stdout).toContain("Opened change ch-002 (software-hotfix@2.0.0) on swstudio/ch-002.");
    expect(parse(readFileSync(path.join(root, ".swstudio/changes/ch-002/change.yaml"), "utf8")).base).toBe("gate/ch-001/release-1");
    expect((await run(["change", "status", "ch-001"])).stdout).toContain("Status:    COMPLETED");
    expect((await run(["status"])).stdout).toContain("Change:    ch-002 — Crash on start (hotfix)");
  }, 60_000);
});

describe("backlog and hotfix pre-emption (D-101)", () => {
  it("keeps the Human's order, starts the top item, and lets a hotfix pause a running change", async () => {
    const { root, run, git } = await released();
    expect((await run(["change", "add", "Dark mode"])).stdout).toContain("1. [feature] Dark mode");
    expect((await run(["change", "add", "Offline list", "--profile", "small", "--note", "post-launch review"])).stdout).toContain("2. [small] Offline list — post-launch review");
    expect((await run(["change", "move", "2", "1"], { CLAUDECODE: "1" })).stderr).toContain("needs the Human");
    expect((await run(["change", "move", "2", "1"])).stdout).toMatch(/1\. \[small\] Offline list[\s\S]*2\. \[feature\] Dark mode/);
    expect(git("status", "--porcelain")).toBe("");

    const started = await run(["change", "new"]);
    expect(started.code, started.stderr).toBe(0);
    expect(started.stdout).toContain("Opened change ch-001 (software-change@2.0.0)");
    expect(parse(readFileSync(path.join(root, ".swstudio/changes/ch-001/change.yaml"), "utf8")).change).toMatchObject({ title: "Offline list", profile: "small" });
    expect(readFileSync(path.join(root, "docs/changes/backlog.md"), "utf8")).not.toContain("Offline list");

    expect((await run(["change", "new", "Another"])).stderr).toContain("only a hotfix may pre-empt it");
    const hotfix = await run(["change", "new", "Crash on start", "--profile", "hotfix"]);
    expect(hotfix.code, hotfix.stderr).toBe(0);
    expect(hotfix.stderr).toContain("Change ch-001 is paused while hotfix ch-002 runs");
    expect((await run(["status"])).stdout).toContain("Change:    ch-002 — Crash on start (hotfix)");
    expect(git("branch", "--show-current")).toBe("swstudio/ch-002");   // from the release tag: the paused change waits on its own branch
    expect((await run(["change", "new", "Second fix", "--profile", "hotfix"])).stderr).toContain("A hotfix is already running");
    expect(readFileSync(path.join(root, ".swstudio/history.jsonl"), "utf8")).toContain('"event":"CHANGE_PAUSED","by":"ch-002"');

    await finish(root, run, "ch-002", "software-hotfix");
    // back on the paused change's branch with the hotfix's release merged in: it is active again, the hotfix closed
    const resumed = await run(["change", "resume"]);
    expect(resumed.code, resumed.stderr).toBe(0);
    expect(resumed.stdout).toContain("On swstudio/ch-001 with gate/ch-002/release-1 merged in; ch-001 is active again.");
    expect(git("status", "--porcelain")).toBe("");
    expect(existsSync(path.join(root, ".swstudio/changes/ch-002/change.yaml"))).toBe(true);
    expect((await run(["status"])).stdout).toContain("Change:    ch-001 — Offline list (small)");
    expect((await run(["change", "list"])).stdout).toContain("* ch-001  Offline list  [small]  scope, READY");
  }, 90_000);
});

describe("swstudio eject", () => {
  it("is a dry run by default, needs the Human, and keeps docs and the project's own config", async () => {
    const s = studio([REPO_WORKFLOWS]);
    expect((await s.run(["new", "-n", "Leave", "-i", "idea=x"])).code).toBe(0);
    const root = s.project("leave");
    const settings = path.join(root, ".claude/settings.json");
    const own = { ...JSON.parse(readFileSync(settings, "utf8")), model: "opus" };
    own.permissions.allow.push("Bash(npm test*)");
    writeFile(root, ".claude/settings.json", JSON.stringify(own));
    writeFile(root, "CLAUDE.md", `${readFileSync(path.join(root, "CLAUDE.md"), "utf8")}\n# Our rules\n`);
    execFileSync("git", ["commit", "-qam", "own config"], { cwd: root, env: s.env as NodeJS.ProcessEnv });

    const dry = await s.run(["eject"], { cwd: root });
    expect(dry.stdout).toContain("remove  .swstudio");
    expect(dry.stdout).toContain("update  .claude/settings.json");
    expect(dry.stdout).toContain("Dry run: nothing changed.");
    expect(existsSync(path.join(root, ".swstudio"))).toBe(true);
    expect((await s.run(["eject", "--yes"], { cwd: root, env: { CLAUDECODE: "1" } })).stderr).toContain("Error [HumanOnly]");

    expect((await s.run(["eject", "--yes"], { cwd: root })).code).toBe(0);
    expect(existsSync(path.join(root, ".swstudio"))).toBe(false);
    expect(existsSync(path.join(root, "AI_STATUS.md"))).toBe(false);
    expect(existsSync(path.join(root, ".claude/skills/swstudio-stage"))).toBe(false);
    expect(existsSync(path.join(root, "docs/product/idea.md"))).toBe(true);
    expect(readFileSync(path.join(root, "CLAUDE.md"), "utf8")).toBe("# Our rules\n");
    expect(JSON.parse(readFileSync(settings, "utf8"))).toEqual({ model: "opus", permissions: { allow: ["Bash(npm test*)"] } });
  });
});

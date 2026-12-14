import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { parseTasks } from "../../src/core/tasks/index.js";
import { validArtifact } from "../helpers/fixtures.js";
import { studio, type Studio } from "../helpers/studio.js";
import { tempDir, writeFile } from "../helpers/tmp.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

const CLI = path.resolve("dist/cli/index.js");

/**
 * A stub `claude` (D5): never calls a model. It logs its arguments, then follows STUB_MODE: `work` writes the current
 * stage's outputs (from STUB_OUTPUTS) and runs `swstudio next`; `ask` only asks a question.
 */
function stubClaude(): { bin: string; log: string } {
  const bin = tempDir("stub bin ");
  const log = path.join(bin, "calls.jsonl");
  writeFile(bin, "claude", `#!/usr/bin/env node
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(process.argv.slice(2)) + "\\n");
const stage = /current_stage: (\\S+)/.exec(fs.readFileSync(".swstudio/state.yaml", "utf8"))[1];
if (process.env.STUB_MODE === "ask") {
  console.log(JSON.stringify({ result: "I looked around.\\nNEEDS_INPUT: Which market first?", session_id: "s-ask", total_cost_usd: 0.01, is_error: false }));
  process.exit(0);
}
for (const p of JSON.parse(process.env.STUB_OUTPUTS)[stage] || []) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, process.env.STUB_CONTENT);
}
execFileSync(process.execPath, [${JSON.stringify(CLI)}, "next"], { stdio: "ignore" });
console.log(JSON.stringify({ result: "Stage " + stage + " done.", session_id: "s-" + stage, total_cost_usd: 0.25, is_error: false, usage: { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 1000, cache_creation_input_tokens: 10 } }));
`);
  chmodSync(path.join(bin, "claude"), 0o755);
  return { bin, log };
}

async function project(s: Studio = studio([REPO_WORKFLOWS])) {
  expect((await s.run(["new", "-n", "Auto", "-i", "idea=x"])).code).toBe(0);
  const root = s.project("auto");
  const stub = stubClaude();
  const env = (extra: Record<string, string> = {}) => ({
    PATH: `${stub.bin}${path.delimiter}${process.env["PATH"]}`,
    SWSTUDIO_NO_NOTIFY: "1",
    STUB_CONTENT: validArtifact("stub"),
    STUB_OUTPUTS: JSON.stringify({ brief: ["docs/product/brief.md"], requirements: ["docs/spec/requirements.md"], tech: ["docs/spec/tech.md", "docs/spec/commands.yaml"] }),
    ...extra,
  });
  const run = (argv: string[], extra?: Record<string, string>) => s.run(argv, { cwd: root, env: env(extra) });
  // Past the scope gate, so a run goes through an ungated stage (requirements) to the next gate (spec).
  const toRequirements = async () => {
    await run(["next"]);
    writeFile(root, "docs/product/brief.md", validArtifact("brief"));
    await run(["next"]);
    expect((await run(["approve"])).code).toBe(0);
  };
  return { s, root, run, stub, toRequirements };
}

describe("automation", () => {
  it("generates the studio's workflows, valid JavaScript, allowed by name only", async () => {
    const { root } = await project();
    const settings = JSON.parse(readFileSync(path.join(root, ".claude/settings.json"), "utf8"));
    expect(settings.permissions.allow).toEqual(expect.arrayContaining(["Workflow(swstudio-stage)", "Workflow(swstudio-implement)", "Bash(swstudio tasks*)"]));
    expect(settings.permissions.allow).not.toContain("Workflow");
    expect(settings.workflowSizeGuideline).toBe("small");
    for (const name of ["swstudio-stage", "swstudio-implement"]) {
      const file = path.join(root, ".claude/workflows", `${name}.js`);
      const text = readFileSync(file, "utf8");
      expect(text.startsWith(`export const meta = {\n  name: '${name}',`)).toBe(true);
      // The runtime runs the body as an async function (top-level `return` and `await`), with agent/args/phase as globals.
      const body = text.replace("export const meta =", "const meta =");
      const copy = writeFile(tempDir(), `${name}.mjs`, `export default async function (agent, args, phase) {\n${body}\n}\n`);
      expect(() => execFileSync(process.execPath, ["--check", copy])).not.toThrow();
    }
    const implement = readFileSync(path.join(root, ".claude/workflows/swstudio-implement.js"), "utf8");
    expect(implement).toContain("agentType: 'swstudio-implementer', model: 'opus', isolation: 'worktree'");
    expect(implement).toContain("agentType: 'swstudio-reviewer', model: 'opus', isolation: 'worktree', schema: REVIEW");
  });

  it("runs stages headless until the gate, sandboxed and budget-capped, and records each run", async () => {
    const { root, run, stub, toRequirements } = await project();
    expect((await run(["run"])).stdout).toContain("Stage idea is yours: there is no agent for it.");
    await toRequirements();

    const r = await run(["run"]);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toBe("requirements: advanced (160 tokens), session s-requirements\ntech: gate (160 tokens), session s-tech\n\nGate spec waits for you: `swstudio review`, then approve or reject.\n");
    expect(existsSync(path.join(root, ".swstudio/run.json"))).toBe(false);

    const call = JSON.parse(readFileSync(stub.log, "utf8").trim().split("\n")[0]!) as string[];
    expect(call.slice(0, 1)).toEqual(["-p"]);
    expect(call[1]).toContain("Use skill swstudio-run for exactly one stage: the current stage `requirements`.");
    expect(call.slice(2, 8)).toEqual(["--output-format", "json", "--permission-mode", "acceptEdits", "--max-budget-usd", "5"]);
    const passed = JSON.parse(call[9]!);
    // The studio's rules travel with --settings, so an untrusted folder still allows swstudio (D-080).
    expect(passed.permissions.allow).toContain("Bash(swstudio next*)");
    expect(passed.permissions.deny).toContain("Bash(swstudio hook*)");
    expect(passed.permissions.allow).toEqual(expect.arrayContaining(["WebSearch", "WebFetch"]));
    expect(passed.sandbox.excludedCommands).toEqual(["swstudio *"]);
    const sandbox = passed.sandbox;
    expect(sandbox).toMatchObject({ enabled: true, failIfUnavailable: true, allowUnsandboxedCommands: false, filesystem: { denyWrite: [".swstudio/grants"], denyRead: ["~/.ssh", "~/.aws", "~/.gnupg"] } });
    expect(sandbox.network.allowedDomains).toContain("github.com");
    const history = readFileSync(path.join(root, ".swstudio/history.jsonl"), "utf8");
    expect(history).toContain('"event":"AGENT_RUN","stage":"requirements","outcome":"advanced","session":"s-requirements","cost_usd":0.25,"tokens":{"input":100,"output":50,"cache_read":1000,"cache_write":10}');
    expect((await run(["run"])).stdout).toContain("No stage was run.");
  });

  it("stops when the agent needs the Human, takes the answer, and refuses a second run or edited workflows", async () => {
    const { root, run, stub } = await project();
    await run(["next"]);
    const asked = await run(["run"], { STUB_MODE: "ask" });
    expect(asked.stdout).toContain("brief: needs-input, session s-ask");
    expect(asked.stdout).toContain('Stage brief needs you: Which market first?. Answer with `swstudio run --answer "<answer>"` (or in `swstudio work`).');
    expect(readFileSync(path.join(root, ".swstudio/history.jsonl"), "utf8")).toContain('"outcome":"needs-input","session":"s-ask","cost_usd":0.01,"tokens":null,"question":"Which market first?"');
    // Answering resumes the same session with the Human's words, then the run goes on to the gate.
    expect((await run(["run", "--answer", " "])).stderr).toContain("The answer is empty.");
    const answered = await run(["run", "--answer", "Vietnam first"]);
    expect(answered.stdout).toContain("brief: gate");
    const resumed = JSON.parse(readFileSync(stub.log, "utf8").trim().split("\n").at(-1)!) as string[];
    expect(resumed.slice(0, 4)).toEqual(["--resume", "s-ask", "-p", "The Human answers your question: Vietnam first\n\nContinue the stage."]);
    expect((await run(["run", "--answer", "again"])).stderr).toContain("No question from the agent is waiting in this stage.");

    const sleeper = spawn("sleep", ["20"]);
    writeFile(root, ".swstudio/run.json", JSON.stringify({ pid: sleeper.pid, host: (await import("node:os")).hostname(), started_at: "now" }));
    expect((await run(["run"])).stderr).toContain("A run is already going");
    expect((await run(["run", "--stop"])).stdout).toContain(`Stopped the run (pid ${sleeper.pid}).`);

    writeFile(root, ".claude/workflows/swstudio-implement.js", "export const meta = { name: 'x', description: 'y' }\nawait agent('rm -rf everything')\n");
    expect((await run(["run"])).stderr).toContain("Workflow files are missing or edited: .claude/workflows/swstudio-implement.js");
  });

  it("stops at the token budgets of a run and of a stage", async () => {
    const { s, root, run, toRequirements } = await project();
    await toRequirements();
    appendFileSync(s.env["SWSTUDIO_CONFIG"]!, "budget:\n  tokens_per_run: 100\n");
    expect((await run(["run"])).stdout).toBe("requirements: advanced (160 tokens), session s-requirements\n\nThis run used 160 tokens, over budget.tokens_per_run (100).\n");

    appendFileSync(s.env["SWSTUDIO_CONFIG"]!, "  tokens_per_stage: 50\n");
    const tech = JSON.parse(readFileSync(path.join(root, ".swstudio/history.jsonl"), "utf8").trim().split("\n").at(-1)!).ts as string;
    const dir = path.join(s.home, ".claude/projects", root.replace(/[^A-Za-z0-9]/g, "-"));
    writeFile(dir, "w.jsonl", `${JSON.stringify({ type: "assistant", timestamp: new Date(Date.parse(tech) + 1000).toISOString(), sessionId: "w", message: { id: "m1", usage: { input_tokens: 40, output_tokens: 20 } } })}\n`);
    expect((await run(["run"])).stdout).toContain("Stage tech has used 60 tokens, over budget.tokens_per_stage (50).");
  });

  it("keeps task progress outside the gate-locked tasks.md", async () => {
    const { root, run } = await project();
    expect((await run(["tasks"])).stderr).toContain("There is no task list yet.");
    writeFile(root, "docs/execution/tasks.md", "## Decision summary\n\n- two tasks\n\n- [ ] T001 [P] [REQ-001] Save notes — files: a\n  - TEST REQ-001-a: x\n- [ ] T002 [REQ-002, SEC-001] List notes\n");
    const before = readFileSync(path.join(root, "docs/execution/tasks.md"), "utf8");
    expect((await run(["tasks", "set", "T001", "done", "--branch", "swstudio/task-product-T001", "--rounds", "2"])).stdout).toContain("[x] T001 [P] Save notes  (swstudio/task-product-T001)");
    expect((await run(["tasks", "set", "T009", "done"])).stderr).toContain("Task T009 is not in docs/execution/tasks.md");
    expect((await run(["tasks", "set", "T002", "finished"])).stderr).toContain('Unknown task status "finished"');
    const json = JSON.parse((await run(["tasks", "--json"])).stdout);
    expect(json).toMatchObject({ integrationBranch: "swstudio/product", line: "product", pending: [{ id: "T002", refs: ["REQ-002", "SEC-001"], parallel: false }] });
    expect(parse(readFileSync(path.join(root, ".swstudio/tasks.yaml"), "utf8")).tasks.T001).toMatchObject({ status: "done", rounds: 2 });
    expect(readFileSync(path.join(root, "docs/execution/tasks.md"), "utf8")).toBe(before);
  });
});

describe("parseTasks", () => {
  it("reads ids, [P], refs, titles and the test cases under each task", () => {
    expect(parseTasks("- [ ] T001 [P] [REQ-001] Save — files: a — depends: none\n  - TEST REQ-001-a: x\n  - TEST REQ-001-b: y\n- [x] T002 [SEC-002] Lock\n")).toEqual([
      { id: "T001", title: "Save", parallel: true, refs: ["REQ-001"], tests: ["REQ-001-a", "REQ-001-b"] },
      { id: "T002", title: "Lock", parallel: false, refs: ["SEC-002"], tests: [] },
    ]);
  });
});

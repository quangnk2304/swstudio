import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { validArtifact } from "../helpers/fixtures.js";
import { studio, type Studio } from "../helpers/studio.js";
import { writeFile } from "../helpers/tmp.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

const state = (root: string) => parse(readFileSync(path.join(root, ".swstudio/state.yaml"), "utf8"));
const history = (root: string) => readFileSync(path.join(root, ".swstudio/history.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const CLAUDE = { CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: "s1" };

async function atGate() {
  const s: Studio = studio();
  expect((await s.run(["new", "-w", "abc@1.0.0", "-n", "Abc", "-i", "brief=x"])).code).toBe(0);
  const root = s.project("abc");
  const run = (argv: string[], env?: Record<string, string>) => s.run(argv, { cwd: root, env });
  expect((await run(["next"])).code).toBe(0);
  writeFile(root, "out/b.md", "b\n");
  expect((await run(["next"])).code).toBe(0);
  return { s, root, run };
}

describe("reject, reopen and gate review", () => {
  it("reject sends the stage back with the reason until the gate is approved", async () => {
    const { root, run } = await atGate();
    expect((await run(["reject", "b-review"])).stderr).toContain("--reason");
    expect((await run(["reject", "a", "--reason", "x"])).stderr).toContain('Gate "a" is not waiting for approval');

    const r = await run(["reject", "b-review", "--reason", "Add the numbers"]);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toContain("Rejected gate b-review");
    expect(state(root)).toMatchObject({ current_stage: "b", status: "READY", current_gate: null, rejections: { "b-review": "Add the numbers" } });
    const status = (await run(["status"])).stdout;
    expect(status).toContain("Rejected:  b-review: Add the numbers");
    expect(status).toContain('The Human rejected gate `b-review`: "Add the numbers"');

    expect((await run(["next"])).code).toBe(0);
    expect((await run(["approve", "--note", "Numbers added"])).code).toBe(0);
    expect(state(root).rejections).toBeUndefined();
    expect(history(root).filter((e) => e.event.startsWith("GATE_"))).toMatchObject([
      { event: "GATE_PENDING" },
      { event: "GATE_REJECTED", gate: "b-review", reason: "Add the numbers" },
      { event: "GATE_PENDING" },
      { event: "GATE_APPROVED", gate: "b-review", note: "Numbers added" },
    ]);
  });

  it("reopen goes back to a completed stage and the gate is approved again with a diff to review", async () => {
    const { s, root, run } = await atGate();
    expect((await run(["approve"])).code).toBe(0);
    expect((await run(["reopen", "c"])).stderr).toContain("Only a completed stage can be reopened");

    const r = await run(["reopen", "b"]);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toContain("Reopened b (from c)");
    expect(state(root)).toMatchObject({ current_stage: "b", status: "READY", completed_stages: ["a"], approved_gates: [] });
    expect(state(root).gate_hashes).toBeUndefined();
    expect(history(root).at(-2)).toMatchObject({ event: "STAGE_REOPENED", stage: "b", from: "c", gates: ["b-review"] });

    writeFile(root, "out/b.md", "b\nmore\n");
    expect((await run(["review"])).stderr).toContain("No gate is waiting for review");
    expect((await run(["next"])).code).toBe(0);
    const review = (await run(["review"])).stdout;
    expect(review).toContain("Gate b-review (stage b)");
    expect(review).toContain("- [ ] B says what it decides");
    expect(review).toContain("Changes since gate/product/b-review-1:");
    expect(review).toContain("+more");
    expect((await run(["approve"])).code).toBe(0);
    const tags = execFileSync("git", ["tag", "-l"], { cwd: root, env: s.env as NodeJS.ProcessEnv, encoding: "utf8" }).trim().split("\n");
    expect(tags).toEqual(["gate/product/b-review-1", "gate/product/b-review-2"]);
  });

  it("reject and reopen need the Human inside Claude Code", async () => {
    const { run } = await atGate();
    expect((await run(["reject", "b-review", "--reason", "no"], CLAUDE)).stderr).toContain("Error [HumanOnly]");
    expect((await run(["reopen", "a"], CLAUDE)).stderr).toContain("Error [HumanOnly]");
  });
});

describe("swstudio check artifacts", () => {
  it("reports content problems of the outputs so far", async () => {
    const s = studio([REPO_WORKFLOWS]);
    expect((await s.run(["new", "-n", "Cafe", "-i", "idea=x"])).code).toBe(0);
    const cwd = s.project("cafe");
    expect((await s.run(["check", "artifacts"], { cwd })).stdout).toContain("Artifacts OK (1 stage(s) checked).");
    await s.run(["next"], { cwd });
    writeFile(cwd, "docs/product/brief.md", "## Decision summary\n\n- see https://a.example\n");
    const r = await s.run(["check", "artifacts"], { cwd });
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("docs/product/brief.md (brief):\n  - `## Decision summary` has no `Verdict:` line\n  - `## Decision summary` has no `Needs you:` line (write `none` when nothing needs the Human)\n  - has 1 source link(s) (at least 3)");
    expect((await s.run(["status"], { cwd })).stdout).toContain("Fix the content of `docs/product/brief.md`");
    writeFile(cwd, "docs/product/brief.md", validArtifact("Brief"));
    expect(JSON.parse((await s.run(["check", "artifacts", "--json"], { cwd })).stdout)).toMatchObject({ ok: true, stages: ["idea", "brief"] });
  });
});

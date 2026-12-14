import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse, stringify } from "yaml";
import { describe, expect, it } from "vitest";
import { studio, type Studio } from "../helpers/studio.js";
import { writeFile } from "../helpers/tmp.js";

const git = (s: Studio, cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, env: s.env as NodeJS.ProcessEnv, encoding: "utf8" }).trim();

async function abc(s: Studio) {
  expect((await s.run(["new", "-w", "abc@1.0.0", "-n", "Abc", "-i", "brief=x"])).code).toBe(0);
  return s.project("abc");
}

async function toGate(s: Studio, root: string) {
  expect((await s.run(["next"], { cwd: root })).code).toBe(0);
  writeFile(root, "out/b.md", "b\n");
  const r = await s.run(["next"], { cwd: root });
  expect(r.code, r.stderr).toBe(0);
}

describe("git per stage and artifact lock", () => {
  it("new commits once on main and works on swstudio/product; next commits; approve tags", async () => {
    const s = studio();
    const root = await abc(s);
    expect(git(s, root, "log", "--format=%s", "main")).toBe("swstudio: create project");
    expect(git(s, root, "branch", "--show-current")).toBe("swstudio/product");
    expect(readFileSync(path.join(root, ".gitignore"), "utf8")).toContain(".swstudio/lock");

    await toGate(s, root);
    const approved = await s.run(["approve"], { cwd: root });
    expect(approved.code, approved.stderr).toBe(0);
    expect(approved.stdout).toContain("gate/product/b-review-1");
    expect(git(s, root, "status", "--porcelain")).toBe("");
    expect(git(s, root, "log", "--format=%s").split("\n").slice(0, 3)).toEqual(["swstudio: approve b-review", "swstudio: b outputs", "swstudio: a outputs"]);
    expect(git(s, root, "tag", "-l")).toBe("gate/product/b-review-1");
    expect(git(s, root, "branch", "--list", "main", "--format=%(objectname:short)")).toBe(git(s, root, "rev-parse", "--short", "main"));
    expect(git(s, root, "log", "--format=%s", "main").split("\n")).toHaveLength(1);
    expect(Object.keys(parse(readFileSync(path.join(root, ".swstudio/state.yaml"), "utf8")).gate_hashes["b-review"])).toEqual(["a.md", "out/b.md"]);
  });

  it("a changed approved output makes the gate stale, blocks next, and re-approval tags n+1", async () => {
    const s = studio();
    const root = await abc(s);
    await toGate(s, root);
    expect((await s.run(["approve"], { cwd: root })).code).toBe(0);

    writeFile(root, "out/b.md", "edited after approval\n");
    const status = await s.run(["status"], { cwd: root });
    expect(status.stdout).toContain("changed after gate `b-review` was approved");
    expect(status.stdout).toContain("Stale:     b-review: out/b.md changed after approval");
    const blocked = await s.run(["next"], { cwd: root });
    expect(blocked.code).toBe(1);
    expect(blocked.stderr).toContain("Error [GateStale]");

    const again = await s.run(["approve", "b-review"], { cwd: root });
    expect(again.code, again.stderr).toBe(0);
    expect(git(s, root, "tag", "-l").split("\n")).toEqual(["gate/product/b-review-1", "gate/product/b-review-2"]);
    expect((await s.run(["approve", "b-review"], { cwd: root })).stderr).toContain("already approved and its outputs are unchanged");
    writeFile(root, "c.md", "c\n");
    expect((await s.run(["next"], { cwd: root })).code).toBe(0);
  });

  it("skips the commit with a notice when other files changed or on another branch", async () => {
    const s = studio();
    const root = await abc(s);
    writeFile(root, "notes.txt", "mine\n");
    const r = await s.run(["next"], { cwd: root });
    expect(r.code, r.stderr).toBe(0);
    expect(r.stderr).toContain("Not committed: other files have changes (notes.txt)");
    git(s, root, "stash", "-u");
    git(s, root, "checkout", "-q", "main");
    expect((await s.run(["next"], { cwd: root })).stderr).toContain('branch "main" is not a swstudio/… working branch');
  });

  it("a held lock makes a second command fail with ProjectBusy; a dead holder's lock is taken over", async () => {
    const s = studio();
    const root = await abc(s);
    const lock = path.join(root, ".swstudio/lock");
    const host = parse(readFileSync(path.join(root, ".swstudio/state.yaml"), "utf8")).host as string;
    writeFileSync(lock, JSON.stringify({ pid: process.pid, host, command: "next", started_at: "2026-11-01T00:00:00Z" }));
    const busy = await s.run(["next"], { cwd: root });
    expect(busy.code).toBe(1);
    expect(busy.stderr).toContain("Error [ProjectBusy]");
    expect((await s.run(["status"], { cwd: root })).code).toBe(0); // reads need no lock

    writeFileSync(lock, JSON.stringify({ pid: 2 ** 22 + 12345, host, command: "next", started_at: "2026-11-01T00:00:00Z" }));
    const recovered = await s.run(["next"], { cwd: root });
    expect(recovered.code, recovered.stderr).toBe(0);
    expect(recovered.stderr).toContain("Took over a stale lock");
  });

  it("stops when state was written on another host and this checkout has uncommitted studio changes", async () => {
    const s = studio();
    const root = await abc(s);
    const file = path.join(root, ".swstudio/state.yaml");
    writeFileSync(file, stringify({ ...parse(readFileSync(file, "utf8")), host: "other-mac" }));
    const r = await s.run(["next"], { cwd: root });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("Error [StateConflict]");
    git(s, root, "commit", "-qam", "pulled from other-mac");
    expect((await s.run(["next"], { cwd: root })).code).toBe(0);
  });

  it("a command inside a linked worktree reads and writes the main worktree's state", async () => {
    const s = studio();
    const root = await abc(s);
    const wt = path.join(s.home, "wt");
    git(s, root, "worktree", "add", "-q", "-b", "task", wt);
    const r = await s.run(["next"], { cwd: wt });
    expect(r.code, r.stderr).toBe(0);
    expect(parse(readFileSync(path.join(root, ".swstudio/state.yaml"), "utf8")).current_stage).toBe("b");
    expect((await s.run(["status"], { cwd: wt })).stdout).toContain("Stage:     b ");
  });
});

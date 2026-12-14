import { existsSync, readdirSync, readFileSync } from "node:fs";
import { hostname } from "node:os";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { cli } from "../helpers/cli.js";
import { studio } from "../helpers/studio.js";
import { tempDir } from "../helpers/tmp.js";
import { manifest, workflowRoot } from "../helpers/workflows.js";

const NEW_ABC = ["new", "--workflow", "abc@1.0.0", "--name", "Demo Project", "--input", "brief=Build the thing"];

describe("swstudio new", () => {
  it("creates a project bound to the exact workflow version", async () => {
    const s = studio();
    const result = await s.run(NEW_ABC);
    expect(result.stderr).toBe("");
    expect(result.code).toBe(0);
    const root = s.project("demo-project");
    expect(result.stdout).toContain(`Created project at ${root}`);

    expect(parse(readFileSync(path.join(root, ".swstudio/project.yaml"), "utf8"))).toEqual({
      schema_version: 1,
      project: { id: "demo-project", name: "Demo Project" },
      workflow: { id: "abc", version: "1.0.0" },
      studio: { created_with: "0.5.0" },
    });
    expect(parse(readFileSync(path.join(root, ".swstudio/state.yaml"), "utf8"))).toEqual({
      host: hostname(),
      schema_version: 1,
      workflow: { id: "abc", version: "1.0.0" },
      current_stage: "a",
      status: "READY",
      current_gate: null,
      completed_stages: [],
      approved_gates: [],
    });
    const history = readFileSync(path.join(root, ".swstudio/history.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l).event);
    expect(history).toEqual(["PROJECT_CREATED", "STAGE_ENTERED"]);
    expect(readFileSync(path.join(root, "a.md"), "utf8")).toBe("Build the thing\n");
    expect(readFileSync(path.join(root, "README.md"), "utf8")).toContain("ABC project");
    expect(readFileSync(path.join(root, "AI_STATUS.md"), "utf8")).toContain("Stage A (`a`) — 1 of 3");
    expect(existsSync(path.join(root, ".git"))).toBe(true);
    expect(readdirSync(s.projectsRoot)).toEqual(["demo-project"]);
  });

  it("asks for missing values interactively, skipping the picker for a single workflow", async () => {
    const s = studio();
    const result = await s.run(["new"], { answers: ["Asked Name", "asked brief"] });
    expect(result.code).toBe(0);
    expect(readFileSync(path.join(s.project("asked-name"), "a.md"), "utf8")).toBe("asked brief\n");
  });

  it("accepts a bare workflow id when one version is installed", async () => {
    const s = studio();
    const result = await s.run(["new", "-w", "abc", "-n", "Bare", "-i", "brief=x"]);
    expect(result.code).toBe(0);
  });

  it("writes inputs that share an artifact as sections, skipping blank optional ones", async () => {
    const root = workflowRoot({
      "shared/1.0.0": manifest({
        id: "shared",
        bootstrap: {
          inputs: [
            { id: "idea", label: "Idea", artifact: "one.md" },
            { id: "users", label: "Users", required: false, artifact: "one.md" },
            { id: "notes", label: "Notes", required: false, artifact: "one.md" },
          ],
        },
      }),
    });
    const s = studio([root]);
    const r = await s.run(["new", "-w", "shared@1.0.0", "-n", "Shared", "-i", "idea=An idea", "-i", "notes=Some notes"]);
    expect(r.code, r.stderr).toBe(0);
    expect(readFileSync(path.join(s.project("shared"), "one.md"), "utf8")).toBe("## Idea\n\nAn idea\n\n## Notes\n\nSome notes\n");
  });

  it("refuses to overwrite an existing project", async () => {
    const s = studio();
    await s.run(NEW_ABC);
    const again = await s.run(NEW_ABC);
    expect(again.code).toBe(1);
    expect(again.stderr).toContain("Error [ProjectAlreadyExists]");
  });

  it.each([
    ["missing required input", ["new", "-w", "abc@1.0.0", "-n", "X"], "InputInvalid"],
    ["unknown input", [...NEW_ABC, "--input", "nope=1"], "InputInvalid"],
    ["malformed input", ["new", "-w", "abc@1.0.0", "-n", "X", "-i", "brief"], "InputInvalid"],
    ["unusable name", ["new", "-w", "abc@1.0.0", "-n", "!!!", "-i", "brief=x"], "InputInvalid"],
    ["missing name (non-interactive)", ["new", "-w", "abc@1.0.0", "-i", "brief=x"], "InputInvalid"],
    ["unknown workflow", ["new", "-w", "ghost@1.0.0", "-n", "X"], "WorkflowNotFound"],
    ["wrong version", ["new", "-w", "abc@9.9.9", "-n", "X"], "WorkflowVersionUnavailable"],
  ])("fails cleanly on %s", async (_label, argv, code) => {
    const s = studio();
    const result = await s.run(argv);
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(`Error [${code}]`);
    expect(result.stderr).toContain("Next:");
    expect(readdirSync(s.projectsRoot)).toEqual([]);
  });

  it("keeps path traversal names inside projects_root", async () => {
    const s = studio();
    const result = await s.run(["new", "-w", "abc@1.0.0", "-n", "../../escape", "-i", "brief=x"]);
    expect(result.code).toBe(0);
    expect(readdirSync(s.projectsRoot)).toEqual(["escape"]);
  });

  it("reports ConfigMissing without a config", async () => {
    const result = await cli(NEW_ABC, { cwd: tempDir(), env: { SWSTUDIO_CONFIG: path.join(tempDir(), "none.yaml") } });
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("Error [ConfigMissing]");
  });

  it("still creates the project when git is unavailable", async () => {
    const s = studio();
    s.env["PATH"] = "/nonexistent";
    const result = await s.run(NEW_ABC);
    expect(result.code).toBe(0);
    expect(result.stderr).toContain("Warning: git init failed");
    expect(existsSync(path.join(s.project("demo-project"), ".swstudio/state.yaml"))).toBe(true);
  });
});

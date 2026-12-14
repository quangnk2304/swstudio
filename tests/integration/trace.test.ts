import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { studio } from "../helpers/studio.js";
import { writeFile } from "../helpers/tmp.js";
import { FIXTURE_WORKFLOWS, REPO_WORKFLOWS } from "../helpers/workflows.js";

describe("swstudio check trace", () => {
  it("reports missing files, gaps, then passes", async () => {
    const s = studio([REPO_WORKFLOWS]);
    expect((await s.run(["new", "-n", "Notes", "-i", "idea=x"])).code).toBe(0);
    const cwd = s.project("notes");

    let r = await s.run(["check", "trace"], { cwd });
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("missing docs/spec/requirements.md, docs/execution/tasks.md");

    writeFile(cwd, "docs/spec/requirements.md", "- REQ-001: THE SYSTEM SHALL save.\n- SEC-001: THE SYSTEM SHALL encrypt.\n");
    writeFile(cwd, "docs/execution/tasks.md", "- [ ] T001 [REQ-001] Save\n  - TEST REQ-001-a: GIVEN … THEN saved\n");
    r = await s.run(["check", "trace"], { cwd });
    expect(r.code).toBe(1);
    expect(r.stdout).toContain("SEC-001  tasks: —  tests: —");
    expect(r.stdout).toContain("Trace failed: 1 requirement(s)");

    writeFile(cwd, "docs/execution/tasks.md", "- [ ] T001 [REQ-001, SEC-001] Save\n  - TEST REQ-001-a: x\n  - TEST SEC-001-a: y\n");
    r = await s.run(["check", "trace", "--json"], { cwd });
    expect(r.code, r.stdout).toBe(0);
    expect(JSON.parse(r.stdout)).toMatchObject({ ok: true, rows: [{ id: "REQ-001", tasks: ["T001"] }, { id: "SEC-001", tests: ["SEC-001-a"] }] });
  });

  it("explains when the workflow declares no trace files", async () => {
    const s = studio([FIXTURE_WORKFLOWS]);
    expect((await s.run(["new", "-w", "abc@1.0.0", "-n", "Plain", "-i", "brief=Brief"])).code).toBe(0);
    const r = await s.run(["check", "trace"], { cwd: s.project("plain") });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("has no traceability files");
  });
});

describe("design provider setting", () => {
  it("is unset by default and set per project", async () => {
    const s = studio([REPO_WORKFLOWS]);
    expect((await s.run(["new", "-n", "Look", "-i", "idea=x"])).code).toBe(0);
    const cwd = s.project("look");
    const line = async () => (await s.run(["prompt", "design"], { cwd })).stdout.match(/- Design provider: .*/)?.[0];

    expect(await line()).toContain("not chosen yet");
    expect((await s.run(["config", "set", "design-provider", "manual", "--project"], { cwd })).code).toBe(0);
    expect(parse(readFileSync(path.join(cwd, ".swstudio/project.yaml"), "utf8"))).toMatchObject({ design_provider: "manual" });
    expect(await line()).toContain("`manual` (in Claude Code, its adapter skill is `swstudio-design-manual`)");
    expect((await s.run(["config", "set", "design-provider", "claude-design"])).code).toBe(0);
    expect(await line()).toContain("`manual`"); // the project override wins

    const bad = await s.run(["config", "set", "design-provider", "figma"]);
    expect(bad.stderr).toContain("Unknown design provider");
    expect(bad.stderr).toContain("Installed workflows support: claude-design, stitch, local-model, manual");
    expect((await s.run(["config", "set", "design-provider", "figma", "--project"], { cwd })).stderr).toContain("This project's workflow supports");
  });

  it("is absent from workflows without a design (D-107)", async () => {
    const s = studio();
    expect((await s.run(["new", "-w", "abc@1.0.0", "-n", "Plain", "-i", "brief=x"])).code).toBe(0);
    const cwd = s.project("plain");
    expect((await s.run(["prompt"], { cwd })).stdout).not.toContain("Design provider");
    expect((await s.run(["config", "set", "design-provider", "manual", "--project"], { cwd })).stderr).toContain("No installed workflow declares design providers");
  });
});

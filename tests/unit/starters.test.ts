import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { loadRegistry, resolveWorkflow } from "../../src/core/registry/index.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

const software = () => resolveWorkflow(loadRegistry([REPO_WORKFLOWS]), { id: "software", version: "2.0.0" });

describe("software starters", () => {
  it("are never part of the template copied by `new`", () => {
    expect(existsSync(path.join(software().dir, "template/starters"))).toBe(false);
  });

  it("each starter directory has a STARTER.md and no .git", () => {
    const root = path.join(software().dir, "starters");
    for (const entry of readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())) {
      const dir = path.join(root, entry.name);
      expect(existsSync(path.join(dir, "STARTER.md")), `${entry.name}/STARTER.md`).toBe(true);
      expect(existsSync(path.join(dir, ".git")), `${entry.name}/.git`).toBe(false);
      expect(readFileSync(path.join(dir, "STARTER.md"), "utf8")).toMatch(/Technology:/);
    }
  });

  it("each starter follows contract v2: commands, design tokens, CI, acceptance channel", () => {
    const Commands = z.strictObject({
      schema_version: z.literal(1),
      platforms: z.record(z.string(), z.strictObject({ test: z.string(), lint: z.string(), build: z.string(), run: z.string().optional(), package: z.string() }).partial()),
    });
    const root = path.join(software().dir, "starters");
    for (const entry of readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory())) {
      const text = readFileSync(path.join(root, entry.name, "STARTER.md"), "utf8");
      for (const h of ["## Commands", "## Design tokens", "## CI", "## Acceptance channel"]) expect(text, `${entry.name}: ${h}`).toContain(`\n${h}\n`);
      const yaml = /## Commands\n[\s\S]*?```yaml\n([\s\S]*?)```/.exec(text)?.[1];
      expect(Commands.safeParse(parse(yaml ?? "")).success, `${entry.name} commands block`).toBe(true);
      expect(text, `${entry.name} uses 0.3.0 paths`).not.toMatch(/docs\/technical\/|implementation-plan\.md|docs\/product\/requirements/);
    }
  });

  it("the build stage has an instruction and sees the approved technology", () => {
    const stage = software().stages.find((s) => s.id === "build")!;
    expect(stage.instruction).toBe("instructions/build.md");
    expect(stage.context).toContain("docs/spec/tech.md");
  });
});

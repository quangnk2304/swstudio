import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { studio } from "../helpers/studio.js";
import { REPO_WORKFLOWS } from "../helpers/workflows.js";

describe("language setting", () => {
  it("prompt language: --lang over project over config, default vi", async () => {
    const s = studio([REPO_WORKFLOWS]);
    expect((await s.run(["new", "-n", "Lang", "-i", "idea=x"])).code).toBe(0);
    const cwd = s.project("lang");
    const lang = async (...extra: string[]) => (await s.run(["prompt", "brief", ...extra], { cwd })).stdout.match(/artifact in (\w+)\./)?.[1];

    expect(await lang()).toBe("Vietnamese");
    expect((await s.run(["config", "set", "language", "en"], { cwd })).code).toBe(0);
    expect(parse(readFileSync(s.env["SWSTUDIO_CONFIG"]!, "utf8"))).toMatchObject({ language: "en" });
    expect(await lang()).toBe("English");

    expect((await s.run(["config", "set", "language", "vi", "--project"], { cwd })).code).toBe(0);
    expect(parse(readFileSync(path.join(cwd, ".swstudio/project.yaml"), "utf8"))).toMatchObject({ language: "vi" });
    expect(await lang()).toBe("Vietnamese");
    expect(await lang("--lang", "en")).toBe("English");
  });

  it("rejects unknown languages and settings", async () => {
    const s = studio();
    const bad = await s.run(["config", "set", "language", "fr"]);
    expect(bad.code).toBe(1);
    expect(bad.stderr).toContain("Error [InputInvalid]");
    expect((await s.run(["config", "set", "theme", "dark"])).stderr).toContain("Unknown setting");
  });
});

import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assertProjectsRootExists, loadConfig, resolveConfigPath } from "../../src/core/config/index.js";
import { tempDir, writeFile } from "../helpers/tmp.js";

describe("config", () => {
  it("defaults to ~/.config/swstudio/config.yaml and honors SWSTUDIO_CONFIG", () => {
    expect(resolveConfigPath({})).toBe(path.join(homedir(), ".config/swstudio/config.yaml"));
    expect(resolveConfigPath({ SWSTUDIO_CONFIG: "/x/c.yaml" })).toBe("/x/c.yaml");
  });

  it("loads and resolves relative and ~ paths", () => {
    const dir = tempDir();
    const file = writeFile(dir, "cfg/config.yaml", "projects_root: ../Projects\nworkflow_roots:\n  - ~/wf\n  - /abs/wf\n");
    const config = loadConfig(file);
    expect(config.projectsRoot).toBe(path.join(dir, "Projects"));
    expect(config.workflowRoots).toEqual([path.join(homedir(), "wf"), "/abs/wf"]);
  });

  it("reads local_model with resolved paths and defaults (D-106)", () => {
    const dir = tempDir();
    const file = writeFile(dir, "config.yaml", "projects_root: /p\nworkflow_roots: [/w]\nlocal_model:\n  server: ~/llama/llama-server\n  model: models/m.gguf\n");
    expect(loadConfig(file).localModel).toEqual({ server: path.join(homedir(), "llama/llama-server"), model: path.join(dir, "models/m.gguf"), url: null, context: 32768, browser: null });
    expect(loadConfig(writeFile(dir, "plain.yaml", "projects_root: /p\nworkflow_roots: [/w]\n")).localModel.server).toBeNull();
  });

  it("reports ConfigMissing", () => {
    expect(() => loadConfig(path.join(tempDir(), "none.yaml"))).toThrow(expect.objectContaining({ code: "ConfigMissing" }));
  });

  it.each([
    ["broken yaml", "projects_root: [\n"],
    ["missing roots", "projects_root: /x\n"],
    ["unknown key", "projects_root: /x\nworkflow_roots: [/y]\nprovider: chatgpt\n"],
  ])("reports ConfigInvalid for %s", (_label, text) => {
    const file = writeFile(tempDir(), "config.yaml", text);
    expect(() => loadConfig(file)).toThrow(expect.objectContaining({ code: "ConfigInvalid" }));
  });

  it("requires projects_root to exist", () => {
    const dir = tempDir();
    const config = loadConfig(writeFile(dir, "config.yaml", "projects_root: ./P\nworkflow_roots: [./w]\n"));
    expect(() => assertProjectsRootExists(config)).toThrow(expect.objectContaining({ code: "ConfigInvalid" }));
    mkdirSync(path.join(dir, "P"));
    expect(() => assertProjectsRootExists(config)).not.toThrow();
  });
});

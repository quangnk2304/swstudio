import { mkdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findProjectRoot, loadProjectMeta, slugify } from "../../src/core/project/index.js";
import { tempDir, writeFile } from "../helpers/tmp.js";

const META = `schema_version: 1
project:
  id: cafe-spot
  name: Cafe Spot
workflow:
  id: abc
  version: 1.0.0
studio:
  created_with: 0.1.0
`;

describe("slugify", () => {
  it.each([
    ["Cafe Spot", "cafe-spot"],
    ["  Quán Cà Phê Đẹp!  ", "quan-ca-phe-dep"],
    ["Expense__Tracker 2", "expense-tracker-2"],
    ["../../etc", "etc"],
    ["!!!", ""],
  ])("%j -> %j", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

describe("project discovery", () => {
  it("walks up from a nested directory", () => {
    const root = tempDir();
    writeFile(root, ".swstudio/project.yaml", META);
    const nested = path.join(root, "docs/product");
    mkdirSync(nested, { recursive: true });
    expect(findProjectRoot(nested)).toBe(root);
  });

  it("reports ProjectNotFound", () => {
    expect(() => findProjectRoot(tempDir())).toThrow(expect.objectContaining({ code: "ProjectNotFound" }));
  });
});

describe("project metadata", () => {
  it("loads valid metadata", () => {
    const root = tempDir();
    writeFile(root, ".swstudio/project.yaml", META);
    expect(loadProjectMeta(root).workflow).toEqual({ id: "abc", version: "1.0.0" });
  });

  it.each([
    ["broken yaml", "project: [\n"],
    ["wrong schema_version", META.replace("schema_version: 1", "schema_version: 2")],
    ["range version", META.replace("version: 1.0.0", "version: ^1.0.0")],
  ])("reports ProjectInvalid for %s", (_label, text) => {
    const root = tempDir();
    writeFile(root, ".swstudio/project.yaml", text);
    expect(() => loadProjectMeta(root)).toThrow(expect.objectContaining({ code: "ProjectInvalid" }));
  });
});

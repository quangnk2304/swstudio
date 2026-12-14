import { mkdirSync, symlinkSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assertSafeRelativePath, resolveInside, unsafePathReason } from "../../src/core/fs/safe-path.js";
import { tempDir } from "../helpers/tmp.js";

describe("unsafePathReason", () => {
  it.each(["docs/product/idea.md", "a.md", "dir/sub/file.yaml", "./a.md"])("accepts %s", (p) => {
    expect(unsafePathReason(p)).toBeNull();
  });

  it.each([
    ["", "empty"],
    ["/etc/passwd", "Absolute"],
    ["C:/x", "Absolute"],
    ["../x", ".."],
    ["a/../../x", ".."],
    ["a\\b", "Backslash"],
    ["a//b", "Empty path segments"],
    ["a\0b", "NUL"],
  ])("rejects %j", (p, fragment) => {
    expect(unsafePathReason(p)).toContain(fragment);
  });

  it("throws UnsafePath", () => {
    expect(() => assertSafeRelativePath("../x")).toThrow(expect.objectContaining({ code: "UnsafePath" }));
  });
});

describe("resolveInside", () => {
  it("resolves paths inside root (root path contains a space)", () => {
    const root = tempDir();
    expect(resolveInside(root, "docs/a.md")).toBe(path.join(root, "docs/a.md"));
  });

  it("rejects symlink escapes", () => {
    const root = tempDir();
    const outside = tempDir();
    symlinkSync(outside, path.join(root, "docs"));
    expect(() => resolveInside(root, "docs/a.md")).toThrow(expect.objectContaining({ code: "UnsafePath" }));
  });

  it("allows symlinks that stay inside root", () => {
    const root = tempDir();
    mkdirSync(path.join(root, "real"));
    symlinkSync(path.join(root, "real"), path.join(root, "link"));
    expect(resolveInside(root, "link/a.md")).toBe(path.join(root, "link/a.md"));
  });

  it("rejects broken symlinks", () => {
    const root = tempDir();
    symlinkSync(path.join(root, "missing"), path.join(root, "dangling"));
    expect(() => resolveInside(root, "dangling")).toThrow(expect.objectContaining({ code: "UnsafePath" }));
  });
});

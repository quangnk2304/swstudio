import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "../../src");

function tsFiles(dir: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return []; // layer not created yet
  }
  return entries.flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? tsFiles(path) : path.endsWith(".ts") ? [path] : [];
  });
}

function importsOf(file: string): string[] {
  const source = readFileSync(file, "utf8");
  return [...source.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1]!);
}

function violations(layer: string, forbidden: string[]): string[] {
  return tsFiles(join(SRC, layer)).flatMap((file) =>
    importsOf(file)
      .filter((spec) => spec.startsWith("."))
      .map((spec) => relative(SRC, join(file, "..", spec)))
      .filter((target) => forbidden.some((f) => target === f || target.startsWith(`${f}/`)))
      .map((target) => `${relative(SRC, file)} -> ${target}`),
  );
}

describe("architecture boundaries", () => {
  it("core imports neither application nor cli", () => {
    expect(violations("core", ["application", "cli"])).toEqual([]);
  });

  it("application does not import cli", () => {
    expect(violations("application", ["cli"])).toEqual([]);
  });

  it("cli does not import core directly", () => {
    expect(violations("cli", ["core"])).toEqual([]);
  });

  it("AGENTS.md scope matches what is built (no stale bans)", () => {
    const agents = readFileSync(join(import.meta.dirname, "../../AGENTS.md"), "utf8");
    expect(agents).not.toMatch(/Do not implement V0\.3\+ features \([^)]*(Web UI|migrations)/);
  });
});

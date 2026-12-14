import { mkdirSync, symlinkSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { assertStageArtifacts, missingArtifacts, stageArtifacts } from "../../src/core/artifacts/index.js";
import { tempDir, writeFile } from "../helpers/tmp.js";

const stage = { id: "b", requires: ["a.md"], outputs: ["out/b.md", "out/c.md"] };

describe("artifact contract", () => {
  it("lists missing requires and outputs", () => {
    const root = tempDir();
    writeFile(root, "out/b.md", "x");
    expect(stageArtifacts(root, stage)).toEqual({ missingRequires: ["a.md"], missingOutputs: ["out/c.md"] });
  });

  it("treats a directory as missing", () => {
    const root = tempDir();
    mkdirSync(path.join(root, "a.md"));
    expect(missingArtifacts(root, ["a.md"])).toEqual(["a.md"]);
  });

  it("accepts empty files (structural check only)", () => {
    const root = tempDir();
    writeFile(root, "a.md", "");
    expect(missingArtifacts(root, ["a.md"])).toEqual([]);
  });

  it("throws ArtifactMissing listing every missing path", () => {
    const root = tempDir();
    expect(() => assertStageArtifacts(root, stage)).toThrow(
      expect.objectContaining({ code: "ArtifactMissing", details: expect.objectContaining({ missingOutputs: ["out/b.md", "out/c.md"] }) }),
    );
    writeFile(root, "a.md", "x");
    writeFile(root, "out/b.md", "x");
    writeFile(root, "out/c.md", "x");
    expect(() => assertStageArtifacts(root, stage)).not.toThrow();
  });

  it("rejects artifacts reached through a symlink escape", () => {
    const root = tempDir();
    const outside = tempDir();
    writeFile(outside, "b.md", "x");
    symlinkSync(outside, path.join(root, "out"));
    expect(() => missingArtifacts(root, ["out/b.md"])).toThrow(expect.objectContaining({ code: "UnsafePath" }));
  });
});

describe("artifact content checks", async () => {
  const { checkArtifact, sectionsTitled } = await import("../../src/core/artifacts/checks.js");
  const rule = { summary_max_lines: 2, ids: ["REQ"], min_links: 2 };

  it("passes a well-formed artifact", () => {
    expect(checkArtifact("# T\n\n## Decision summary\n\n- a\n- REQ-001\n\n## More\nhttps://x.example https://y.example\n", rule)).toEqual([]);
  });

  it("reports a missing or long summary, malformed ids and too few links", () => {
    expect(checkArtifact("# T\n\n## Intro\n\nREQ-1 and REQ-A\n", rule)).toEqual([
      "does not start with `## Decision summary`",
      "has no REQ-nnn ids",
      "malformed REQ ids (use REQ-001): REQ-1, REQ-A",
      "has 0 source link(s) (at least 2)",
    ]);
    expect(checkArtifact("## Decision summary\n\n- 1\n- 2\n- 3\n", { ids: [], summary_max_lines: 2 })).toEqual(["`## Decision summary` has 3 lines (at most 2)"]);
    expect(checkArtifact("## Decision summary\n\n## Next\n", { ids: [], summary_max_lines: 2 })).toEqual(["`## Decision summary` is empty"]);
  });

  it("finds sections by title at any level", () => {
    const text = "# A\n\n## Open questions\n\n- q1\n\n### Assumptions\n\n- a1\n\n## Next\n";
    expect(sectionsTitled(text, /open questions|assumptions/i)).toEqual(["## Open questions\n\n- q1\n\n### Assumptions\n\n- a1"]);
  });
});

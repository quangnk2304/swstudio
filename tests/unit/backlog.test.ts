import { describe, expect, it } from "vitest";
import { formatBacklog, parseBacklog, updateBacklog } from "../../src/core/backlog/index.js";

describe("the change backlog (D-101, D-105)", () => {
  it("rewrites only the item lines and keeps every other line where it was", () => {
    const previous = "# Change backlog\n\nFrom the baseline:\n\n1. [feature] Export CSV — README\n- [small] Fix typo\nTODO in src/a.ts: retry the upload\n";
    const text = updateBacklog(previous, [{ title: "Fix typo", profile: "small" }, { title: "Export CSV", profile: "feature", note: "README" }]);
    expect(text).toBe("# Change backlog\n\nFrom the baseline:\n\n1. [small] Fix typo\n2. [feature] Export CSV — README\nTODO in src/a.ts: retry the upload\n");
    expect(parseBacklog(text).map((x) => x.title)).toEqual(["Fix typo", "Export CSV"]);
  });

  it("appends items after other text when the file has none, and starts a missing file", () => {
    expect(updateBacklog("# Ideas\nsomething free-form\n", [{ title: "A", profile: "feature" }])).toBe("# Ideas\nsomething free-form\n\n1. [feature] A\n");
    expect(updateBacklog("note\n1. [feature] A\n", [])).toBe("note\n");
    expect(updateBacklog(null, [{ title: "A", profile: "hotfix" }])).toBe(formatBacklog([{ title: "A", profile: "hotfix" }]));
  });
});

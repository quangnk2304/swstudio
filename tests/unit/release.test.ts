import { describe, expect, it } from "vitest";
import { bumpOf, changelogSection, nextVersion, prependChangelog, VERSION_FILES } from "../../src/core/release/index.js";

describe("release preparation (D-097)", () => {
  it("bumps versions from the conventional commits", () => {
    expect(nextVersion("1.2.3", "patch")).toBe("1.2.4");
    expect(nextVersion("1.2.3", "minor")).toBe("1.3.0");
    expect(nextVersion("1.2.3", "major")).toBe("2.0.0");
    expect(nextVersion(null, "patch")).toBe("0.1.0");
    expect(bumpOf(["fix: a", "chore: b"])).toBe("patch");
    expect(bumpOf(["feat(home): a", "fix: b"])).toBe("minor");
    expect(bumpOf(["feat!: drop v1 API"])).toBe("major");
  });

  it("reads and writes each stack's version file", () => {
    const pub = VERSION_FILES.pubspec;
    expect(pub.read("name: app\nversion: 1.4.0+12\n")).toEqual({ version: "1.4.0", build: 12 });
    expect(pub.write("name: app\nversion: 1.4.0+12\n", "1.5.0", 13)).toBe("name: app\nversion: 1.5.0+13\n");
    const xc = VERSION_FILES.xcconfig;
    expect(xc.read("MARKETING_VERSION = 2.0.1\nCURRENT_PROJECT_VERSION = 7\n")).toEqual({ version: "2.0.1", build: 7 });
    expect(xc.write("MARKETING_VERSION = 2.0.1\nCURRENT_PROJECT_VERSION = 7\n", "2.1.0", 8)).toBe("MARKETING_VERSION = 2.1.0\nCURRENT_PROJECT_VERSION = 8\n");
    expect(VERSION_FILES["package.json"].write('{ "name": "w", "version": "0.3.0" }', "0.4.0", 1)).toBe('{ "name": "w", "version": "0.4.0" }');
  });

  it("writes a changelog section and puts it on top", () => {
    const section = changelogSection("1.3.0", "2026-11-05", ["feat(home): search cafés", "fix: crash on empty list", "chore: bump deps", "Merge pull request #3", "docs: readme"]);
    expect(section).toBe("## 1.3.0 (2026-11-05)\n\n### Features\n\n- search cafés\n\n### Fixes\n\n- crash on empty list\n\n### Other changes\n\n- readme\n\n");
    expect(prependChangelog("# Changelog\n\n## 1.2.0 (x)\n", section)).toBe(`# Changelog\n\n${section}## 1.2.0 (x)\n`);
    expect(prependChangelog(null, section)).toBe(`# Changelog\n\n${section}`);
  });
});

import { describe, expect, it } from "vitest";
import { traceRequirements } from "../../src/core/trace/index.js";

const requirements = `## Functional requirements
- REQ-001: WHEN the user taps Save, THE SYSTEM SHALL store the note. Needs SEC-001.
- REQ-002: THE SYSTEM SHALL list notes.
## Security
- SEC-001: THE SYSTEM SHALL encrypt notes at rest.
`;

describe("traceRequirements", () => {
  it("links requirements to tasks and acceptance tests", () => {
    const tasks = `## Phase 1
- [x] T001 [P] [REQ-001, SEC-001] Save note — files: lib/save.dart — depends: none
  - TEST REQ-001-a: GIVEN a note WHEN Save THEN it is stored
  - TEST SEC-001-a: GIVEN a stored note THEN the file is encrypted
- [ ] T002 [REQ-002] List notes
  - TEST REQ-002-a: GIVEN two notes THEN both are listed
`;
    expect(traceRequirements(requirements, tasks)).toEqual({
      rows: [
        { id: "REQ-001", tasks: ["T001"], tests: ["REQ-001-a"] },
        { id: "REQ-002", tasks: ["T002"], tests: ["REQ-002-a"] },
        { id: "SEC-001", tasks: ["T001"], tests: ["SEC-001-a"] },
      ],
      unknown: [],
      ok: true,
    });
  });

  it("fails on a requirement without task or test, and on unknown ids", () => {
    const tasks = `- [ ] T001 [REQ-001, REQ-009] Save note
  - TEST REQ-001-a: …
  - TEST REQ-007-b: …
`;
    const report = traceRequirements(requirements, tasks);
    expect(report.ok).toBe(false);
    expect(report.rows.find((r) => r.id === "REQ-002")).toEqual({ id: "REQ-002", tasks: [], tests: [] });
    expect(report.rows.find((r) => r.id === "SEC-001")).toEqual({ id: "SEC-001", tasks: [], tests: [] });
    expect(report.unknown).toEqual([
      { id: "REQ-009", in: "T001" },
      { id: "REQ-007", in: "REQ-007-b" },
    ]);
  });

  it("ignores ids in prose that is not a task line", () => {
    const report = traceRequirements(requirements, "Notes about REQ-001 and REQ-002.\n");
    expect(report.rows.every((r) => r.tasks.length === 0)).toBe(true);
  });
});

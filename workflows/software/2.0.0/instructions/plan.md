---
role: Technical Lead
objective: Break M1 into small, ordered tasks a coding AI can do one at a time, each tied to the spec and its acceptance tests.
---

## `docs/execution/tasks.md`

- Start with `## Decision summary`: number of tasks, phases, what runs after each phase, open questions.
- One line per task, grouped in phases (setup, foundation, then one phase per M1 flow):

  `- [ ] T001 [P] [REQ-003, SEC-002] <title> — files: <paths> — depends: T000`

  - `T001`: task id, never renumbered. `[P]`: may run in parallel with the other `[P]` tasks of its phase.
  - Every REQ and SEC id of `docs/spec/requirements.md` appears in at least one task.
- Under each task, its acceptance tests: `TEST REQ-003-a: GIVEN … WHEN … THEN …`. The implementer writes them, failing, before the code.
- Small tasks, one focused change each, ordered so the app runs early and stays runnable.

## Rules

- Build the cross-cutting layers `tech.md` marks for M1 (e.g. entitlements, persistence formats), so later milestones do not rework M1.
- Include tasks for measurement events, privacy (consent, data deletion), localisation, the theme generated from `docs/spec/design/tokens.json`, and what the Human must create first (developer accounts, signing).
- Nothing beyond M1's requirements. `swstudio check trace` must pass; the build stage starts right after.

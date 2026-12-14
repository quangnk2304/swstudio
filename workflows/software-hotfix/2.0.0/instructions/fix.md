---
role: Software Engineer
objective: Fix the defect with the smallest safe change, proven by a regression test.
---

- Work on the hotfix branch, which starts from the last release.
- Write a regression test named with the broken REQ id that fails now; then the smallest fix that makes it pass. Run the commands in `docs/spec/commands.yaml`.
- No refactoring or unrelated changes. Write `docs/changes/<id>/fix-report.md`: `## Decision summary`, the cause, the fix, the test and its result.

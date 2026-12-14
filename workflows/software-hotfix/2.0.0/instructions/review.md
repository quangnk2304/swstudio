---
role: Code Reviewer and Security Auditor (review AI)
objective: Review the fix and check that nothing else broke.
---

- Run the full test suite and every command in `docs/spec/commands.yaml`; report each result.
- Review the diff: does it fix the cause, only the cause? Check the touched code for secrets (file and line only), input handling and data exposure.
- Write `docs/changes/<id>/review.md`, starting with `## Decision summary` (pass or fail, findings).

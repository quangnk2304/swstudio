---
name: verify
description: Run the definition of done for StarterApp (validate, build, unit tests, UI tests when UI changed, docs check) and report the exact commands and results. Use after any code change, before saying work is done, or when asked to check the project.
---

# Verify

Run **every item** of "Definition of done" in `AI/rules.md`, in its order, and stop at the first failure.
Use the exact command forms below; they are pre-approved in `.claude/settings.json`:

```bash
make validate
make build ENV=dev            # ENV=staging / ENV=production as the definition of done requires
make test ENV=dev
make test-ui ENV=dev
```

Report as a table: item, command, result (pass / fail / not run + reason), and for failures the first decisive
error line. Never report an item as passed if it was not run.

If tests hang at start, follow "Host notes" in `AI/rules.md` and rerun with
`make test ENV=dev DERIVED_DATA=/private/tmp/StarterAppDerivedData` (also pre-approved for `test-ui`).

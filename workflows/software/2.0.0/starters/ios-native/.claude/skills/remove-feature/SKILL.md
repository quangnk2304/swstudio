---
name: remove-feature
description: Remove a feature module from StarterApp safely with Scripts/remove-feature.sh, including the Example feature. Use when the user asks to delete, drop or clean up a feature.
---

# Remove feature

Rules: "Remove a feature" in `AI/workflows.md`. Deleting source is destructive: confirm the feature name with the
user first unless they named it explicitly.

1. `git status` — the feature's folders must be committed; never pass `--force` without the user's approval.
2. Run:
   ```bash
   ./Scripts/remove-feature.sh <Name>
   ```
   If it refuses because other code references the feature, show the listed references and ask how to proceed.
   Remove references only with approval; do not move them into another feature to silence the check.
3. Run the `verify` skill (including `make test-ui`, since navigation changed).
4. Report what was removed (sources, tests, UI tests, flag, config entries, registration, test plan entry).

---
name: fix-bug
description: Fix a bug in StarterApp test-first, at the lowest responsible layer. Use when the user reports wrong behavior, a crash, a failing test or an error message.
---

# Fix bug

Rules: "Fix a bug" in `AI/workflows.md`, conventions in `AI/rules.md`.

1. Locate the layer: view (rendering), view model (state/flow), repository (data), `HTTPClient` (transport),
   `CoreConfig` (configuration) or build configuration (`Config/`, scripts).
2. Reproduce with a failing test first (Swift Testing in the owning package; stub `HTTPClient` or use an in-memory
   repository, never a live backend). Run just that suite with `make test ENV=dev ONLY_TESTING=<TestTarget>[/<Suite>]`
   (asks for permission) and keep the failing output.
3. Fix the root cause once, in that layer. No workaround in a caller, no unrelated refactor.
4. Run the `verify` skill.
5. Report: cause, fix, the test that failed before and passes after, verify results.

If the bug cannot be reproduced in a test (e.g. simulator-only UI behavior), say so and use a UI test or a manual
step, described exactly.

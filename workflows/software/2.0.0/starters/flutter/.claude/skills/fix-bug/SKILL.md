---
name: fix-bug
description: Fix a bug the template way - reproduce it with a failing test at the layer that owns it, fix the root cause there, keep the test as a regression, verify. Use when the user reports a bug, crash, wrong behavior, error message, failing test or says "lỗi", "fix", "không chạy".
---

# Fix a bug

Do not edit code before step 2 passes.

1. **Understand**. Collect the symptom, the steps, the flavor
   (dev/stg/prod), and logs. Read the code path end to end: page → Bloc
   event handler → use case → repository → data source. Note which flags
   are involved (`<feature>.mock_api` and others in the debug menu).
   If the cause is unclear, list hypotheses with evidence for each and
   check the cheapest first. Do not guess-fix.
2. **Reproduce with a failing test** in the layer that owns the bug:
   | Symptom | Test |
   |---|---|
   | Wrong JSON parsing or field mapping | DTO test in `test/data/models/` |
   | Wrong error or failure type | repository test with a mocked data source throwing `DioException` |
   | Business rule broken | use case test |
   | Wrong state, wrong order, stuck loading | `blocTest` with the exact event sequence |
   | Widget shows wrong thing | widget test with a `MockBloc` state |
   | Only across screens / navigation / guard | integration test in `apps/app/integration_test/` |
   Run it and confirm it fails for the reported reason.
3. **Fix the root cause** at that layer, in shared code if several
   callers are affected (grep every caller first). Do not paper over it
   in the UI. Keep the layer rules and Result/Failure handling intact.
   Never weaken or delete an existing test to get green.
4. **Regression**: the new test now passes. Add one more for the
   nearest edge case (empty, null, offline, 401) if it is cheap.
5. **Verify**: `melos run verify`. For UI bugs also `/self-test`.
6. **Report**: root cause in one or two sentences, the fix with
   `file:line`, the regression test name, and anything not verified
   (for example stg/prod backends, which the mock API cannot cover).

---
name: review-code
description: Review a diff, branch, commit or feature against this template's rules (layers, Bloc-only, Result/Failure, flags, l10n, UI tokens, tests, security) and report ranked findings with file:line. Changes nothing unless asked. Use for "review", "review code", "check my changes", "PR review", "kiểm tra code".
---

# Review code

1. **Scope**: default to `git diff` plus untracked files. Otherwise
   review the commit, branch (`git diff main...HEAD`) or path the user
   names. Read the touched files and their callers, not only the hunks.
2. **Run the machines first** and include their failures:
   `tool/verify_changed.sh` (or `melos run verify` for a branch).
   Do not repeat what the analyzer already says. Focus on what it cannot see.
3. **Check, in this order**:
   - **Correctness**: logic, null and empty cases, async races (events
     arriving while loading, double submit), `Result` branches not
     handled, disposed blocs or streams, router redirects that loop.
   - **Security**: secrets or real URLs or keys in code or
     `flavors.yaml`, tokens outside `SecureStore`, logging of tokens or
     PII (`logBodies` only outside prod), `skipAuth` on endpoints that
     need auth, debug-only code reachable in prod.
   - **Architecture**: domain imports Flutter or Dio; presentation
     imports `data/`; cross-feature `src/` imports; `String.fromEnvironment`
     outside `AppConfig`; DI resolved with `GetIt.instance` in widgets
     instead of `context.di`.
   - **Bloc**: no Cubit; events are freezed unions, one per user action;
     widgets only `add` events and read state; no business logic in
     widgets; states are freezed and complete (loading, empty, error, data);
     a fitting transformer (`droppable`/`restartable`/`sequential`) where
     events can overlap.
   - **Auth/HTTP**: 401 paths cannot loop (`ignoreUnauthorized` on
     logout-like calls), startup work cannot hang, no new loggers that
     print headers or bodies.
   - **Data**: repositories return `Result` via `guard()`, never throw;
     failures mapped to the right `Failure` subtype; fake data source
     updated with the API.
   - **Flags**: key `<feature>.<name>`, listed in the module's `flags`,
     `remote: false` on security-sensitive flags,
     defaults in `flavors.yaml` when they differ per flavor, no flavor
     checks where a flag belongs.
   - **UI and l10n**: no hard-coded user text (ARB with `<feature>_`
     prefix, every locale updated), `AppSpacing`/`context.colors`
     instead of literals, test keys `Key('<feature>_<element>')`,
     accessibility labels on icon buttons.
   - **Tests**: every new use case, repository and Bloc has a mirrored
     test; failure branches are tested; tests assert behavior, not
     implementation details; no skipped or weakened tests.
   - **Size**: dead code, duplicated helpers that exist in `packages/`,
     abstractions or dependencies nobody needs.
4. **Report** findings ranked by severity, one per line:
   `path:line: [critical|major|minor] problem. Fix: ...`
   Then one line on what is good to merge as is, and what you did not
   check. No praise padding.
5. Apply fixes only when the user asks. Then use `/fix-bug` discipline
   (test first for behavior changes) and re-run verify.

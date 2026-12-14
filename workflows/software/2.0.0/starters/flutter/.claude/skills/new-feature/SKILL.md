---
name: new-feature
description: Create a new feature package with clean architecture (domain/data/presentation), feature flags, fake API, tests and app wiring using the mason brick, then implement the requested behavior. Use when the user asks to add a feature, module, screen group or "tính năng".
---

# New feature

0. Once per clone or worktree: `melos run setup` (fetches the bricks).
1. **Names.** Package `name`: snake_case, not a Dart keyword, not an
   existing package (`library` becomes `book_library`). The title users
   see is set separately (step 2). `entity`: singular snake_case. Check
   `features/` for a feature that should own this instead.
2. **Generate and wire.** Pass every brick variable, because mason fails
   without a terminal when one is missing:
   ```bash
   mason make feature --name <name> --entity <entity> --list true --detail true -o .
   dart pub get
   dart run tool/register_feature.dart <name> --title "Library" --title-vi "Thư viện"
   ```
   - `--list`: list screen at `/<name>` plus a home menu entry.
   - `--detail`: screen at `/<name>/:id`, opened from list items or from
     other features through `<Name>Routes.detail(id)`.
   - A detail-only feature (opened from elsewhere): `--list false --detail true`.

   The register tool validates the name before touching anything. It adds
   the package to the app, the module to `features.dart` (before
   Settings/Account; reorder if the menu order matters), the
   `<name>_title` strings, and `<name>.mock_api: true` for dev, then runs
   codegen, fix and format.
3. **Implement** inside out. The generated code is the pattern; also see
   `features/example_crud` (if bootstrap removed it, `features/auth`).
   - **domain**: entity fields, repository methods. Add use cases with
     `mason make usecase --feature <name> --name "<verb noun>" --method <repoMethod> --repository <entity> -o .`
     The file is a stub: set params and return type, and add the method
     to the repository, its impl and both data sources. Business-rule
     checks return `ValidationFailure(code)` with a `static const` code.
   - **data**: DTO fields and JSON keys, real endpoints in `<Entity>Api`
     (resolve the `TODO(template)`), realistic data in the fake, `guard()`
     in the repository.
   - **presentation**: **extend the generated list/detail bloc** with
     new events. Use `mason make bloc` only for an extra screen. Keep the
     state shape (`LoadStatus status`, data, `Failure? failure`). Pick a
     transformer per event: `restartable` loads, `droppable` submits,
     `sequential` mutations. All strings go in ARB with the `<name>_`
     prefix. Handle loading, empty, error with retry, and data. Map
     `ValidationFailure.code` to strings in the page.
   - **links to other features**: see "Cross-feature navigation" in
     CLAUDE.md. Build the target feature first.
4. **Tests**: keep the generated ones passing and add one per branch you
   write (validation, failures, empty, 404). Use `FakeHttpAdapter` for
   the Api. Every use case, repository and bloc needs its mirrored test.
5. Translate the new keys in every ARB, then `melos run l10n`.
6. **Check**: `tool/verify_changed.sh` while iterating. It must pass
   before you move to the next feature. Run `melos run verify` once all
   features are in. For UI, extend
   `apps/app/integration_test/app_flow_test.dart` and run `/self-test`.

Delete a feature with `dart run tool/remove_feature.dart <name>`.

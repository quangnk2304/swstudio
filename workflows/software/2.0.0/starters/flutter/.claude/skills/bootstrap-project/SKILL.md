---
name: bootstrap-project
description: Turn this template into a new app from PROJECT_SPEC.md - rename app and ids, configure environments and flag providers, generate the spec's features, remove the example feature, and get verify green. Use when the user starts a new project or says "bootstrap", "init project", "create app from spec".
---

# Bootstrap a project from PROJECT_SPEC.md

Read `PROJECT_SPEC.md` at the repo root. If it is missing, copy
`docs/PROJECT_SPEC.template.md` to `PROJECT_SPEC.md`, ask the user to fill
it, and stop. Ask about anything required that the spec leaves blank
(app name, ids, API URLs). Never invent production URLs or ids.

Work in this order and run the checks named in each step. Start with
`melos run setup` in a fresh clone or worktree.

1. **Identity**
   - `dart run tool/set_namespace.dart <spec.namespace>` (e.g. `com.acme.shop`).
   - In `config/flavors.yaml` set every flavor's `appName`,
     `applicationId`, `bundleId`, `apiBaseUrl`. Convention: dev/stg ids
     end in `.dev` / `.stg`, prod has no suffix.
   - Root `pubspec.yaml` `melos.name`, and `apps/app/pubspec.yaml`
     `description`. Keep the package name `app` and the workspace name
     `flutter_template_workspace` (melos filters use it).
   - Rewrite `README.md` for the app (what it is, how to run it), keeping
     the commands section.
2. **Remote flags**: set `remoteFlags.provider` per flavor from the spec.
   For `firebase`, run `/add-flag-provider`. For `json`, set `url`.
3. **Environments**: `melos run flavors`.
4. **Features**: for each spec feature, run `/new-feature` one at a time,
   in dependency order (a feature that opens another comes after it), with
   `tool/verify_changed.sh` green after each. Run the full
   `melos run verify` once at the end. Reuse `auth`, `home` and `settings` when the spec
   wants them. Otherwise remove them (step 5). Translate every new
   `<name>_*` key in each ARB (the register tool copies English).
5. **Remove what the spec does not need** with
   `dart run tool/remove_feature.dart <name>` (folder, app dependency,
   module, `<name>.*` flags, `<name>_*` strings):
   - Always remove `example_crud` once the spec's features exist. Use it
     as the reference while building them first.
   - Remove `auth`, `home` or `settings` if the spec says no.
   - `packages/feature_flags_firebase` is not linked into the app; keep it
     unless the user wants it gone (delete the folder, then `dart pub get`).
   - Update `apps/app/integration_test/app_flow_test.dart` to the spec's
     main flow (nav keys are `nav_<route>`, mock flags `<name>.mock_api`).
   - Update `CLAUDE.md`: the Layout section, and every remaining mention
     of a removed feature (`grep -n "example_crud\|Todos" CLAUDE.md`).
6. **Brand**: seed color in `packages/core_ui/lib/src/theme/app_theme.dart`,
   then refresh goldens: `cd packages/core_ui && flutter test --update-goldens`.
   CI goldens render text as boxes on a fixed canvas, so look only at the
   colored parts: the retry button outline and icons follow the new seed.
   Commit the updated PNGs. Supported locales come from the
   ARB files. Add or remove `app_<locale>.arb`.
7. **Check**: `melos run flavors`, `melos run l10n`, `melos run verify`,
   then `/self-test`. Optionally `melos run build:smoke`.
8. **Report**: list what changed, what the spec asked that is not done,
   and every TODO left (real endpoints, translations, icons, signing).

Do not commit unless the user asks.

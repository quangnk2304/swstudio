# Flutter (melos workspace)

- Technology: Flutter (Dart), cross-platform; SDK managed with FVM (`.fvmrc`: `stable`, **minimum Flutter 3.47.8 / Dart 3.13.7**, enforced in the root `pubspec.yaml`: older SDKs still trust the compromised eMudhra intermediate CAs, see https://firebase.google.com/support/guides/compromised-emudhra-intermediate-ca); melos workspace, bloc, mason bricks
- Platforms: iOS and Android (`apps/app/ios`, `apps/app/android`)
- Requires: FVM (`fvm install`), melos, mason; CocoaPods and the `xcodeproj` Ruby gem for iOS flavors
- Identifiers to rename: namespace (`dart run tool/set_namespace.dart <namespace>`); per-flavor `appName`, `applicationId`, `bundleId`, `apiBaseUrl` in `config/flavors.yaml`; root `pubspec.yaml` `melos.name`; `apps/app/pubspec.yaml` `description`. **Never rename by hand**: the bootstrap below does it.

Includes dev/stg/prod flavors, feature modules (`auth`, `home`, `settings`, plus the `example_crud` reference), core packages, local and remote feature flags, l10n, and AI rules (`CLAUDE.md`, `.claude/skills/`). See `README.md` and `CLAUDE.md` in this folder.

## How to use it in an AI Studio project

This starter has no generator. It is copied into the project and then bootstrapped in place by its own `bootstrap-project` skill.

1. **Copy.** Copy this folder's contents into the project root, except `STARTER.md`. Never overwrite existing files, especially `docs/`, `.swstudio/`, `AI_STATUS.md` and `README.md`. If the project already has a `.gitignore`, append this starter's lines instead of replacing it.
2. **Write `PROJECT_SPEC.md`** at the project root from `docs/PROJECT_SPEC.template.md`. Fill it **only** from the approved AI Studio artifacts: `docs/spec/requirements.md`, `docs/spec/platform.md`, `docs/spec/technology.md`, `docs/spec/backend.md`, `docs/spec/architecture.md`, `docs/design/DESIGN.md`, `docs/spec/design/handoff.md`, `docs/execution/tasks.md`. Leave the namespace, bundle/application ids and API URLs blank unless an artifact states them, and ask the Human. Never invent production ids or URLs.
3. **Bootstrap.** Run `fvm install` and `melos run setup`, then follow `.claude/skills/bootstrap-project/SKILL.md` with these AI Studio overrides:
   - Features (its step 4): build them in the order of the tasks in `docs/execution/tasks.md`, one task at a time.
   - README (its step 1): do not replace the project README; add the app sections to it.
   - Commits: follow the implementation instruction (one commit or pull request per plan task). This supersedes the skill's "do not commit unless the user asks".
4. **Report.** In `docs/execution/implementation-report.md`, record: starter `flutter`, the Flutter version actually used (`fvm flutter --version`), the template features kept or removed, and the TODOs the bootstrap lists (endpoints, translations, icons, signing).

## Commands

Copy into `docs/spec/commands.yaml` at `architecture` (keep only the approved platforms). Run from the project root. There is no `run`: `flutter run` is interactive, so the Human runs it.

```yaml
schema_version: 1
platforms:
  android:
    test: melos run test
    lint: melos run format && melos run analyze && melos run arch
    build: cd apps/app && flutter build apk --debug --flavor dev --dart-define-from-file=../../config/dev.json
    package: cd apps/app && flutter build appbundle --release --flavor prod --dart-define-from-file=../../config/prod.json
  ios:
    test: melos run test
    lint: melos run format && melos run analyze && melos run arch
    build: cd apps/app && flutter build ios --debug --no-codesign --flavor dev --dart-define-from-file=../../config/dev.json
    package: cd apps/app && flutter build ipa --release --flavor prod --dart-define-from-file=../../config/prod.json
```

**Accessibility and performance (D-095).** Add per platform when the requirements ask for them:

- `a11y`: a widget test that pumps each main page and runs Flutter's guidelines (`expectLater(tester, meetsGuideline(textContrastGuideline))`, `androidTapTargetGuideline`, `iOSTapTargetGuideline`, `labeledTapTargetGuideline`), then writes `{ "violations": [...] }` for the failures to `$SWSTUDIO_CHECK_OUT`, e.g. `flutter test apps/app/test/a11y_test.dart --dart-define=CHECK_OUT=$SWSTUDIO_CHECK_OUT`.
- `distribute`: per platform, `flutter build ipa …` then `xcrun altool --upload-app` (App Store Connect API key) for iOS, `flutter build appbundle …` then `fastlane supply --track internal` for Android; the Human provides the keys.
- `screens`: an `integration_test` that opens each designed screen and state and saves `binding.takeScreenshot` output as `<screen>-<state>.png` into `$SWSTUDIO_CHECK_OUT` (same names as `docs/spec/design/screens/`).
- `perf`: app size from `flutter build apk --analyze-size --target-platform android-arm64` (its `*-code-size-analysis_*.json`) and startup from an `integration_test` with `traceAction`/`FrameTiming`, written as `{ "metrics": { "app_size_mb": …, "startup_ms": … } }` by a small `tool/perf_report.dart`.

## Design tokens

Generate the theme from `docs/spec/design/tokens.json`; never type colors, spacing or radii by hand.

- `packages/core_ui/lib/src/theme/tokens.dart`: spacing, radius and other scales (`AppSpacing`, `AppRadius`, …).
- `packages/core_ui/lib/src/theme/app_colors.dart` and `app_theme.dart`: `ColorScheme` and `AppColors` for each theme (light, dark) in the tokens; type scale and fonts in `TextTheme`.
- Start each generated file with `// Generated from docs/spec/design/tokens.json. Do not edit by hand.` When the tokens change, regenerate these files in the same change.

## CI

`.github/workflows/ci.yml` (copied with the starter): format, analyze, architecture rules, tests and coverage, and a check that generated code is committed. Keep it and make it pass; add the native smoke build (`melos run build:smoke`) on a macOS runner when the project needs it.

## Acceptance channel

`human-acceptance` gets a real build per approved platform: **TestFlight** for iOS (`package` for ios, then upload with Xcode or Transporter) and **Play internal testing** for Android (`package` for android). The Human owns the Apple Developer and Play Console accounts, signing and the uploads.

## Never copy

Build output and per-machine files: `build/`, `.dart_tool/`, `.fvm/`, `.claude/worktrees/`, `local.properties`, `.DS_Store`. This folder's `.gitignore` lists them. They are regenerated by `fvm install` and `melos run setup`.

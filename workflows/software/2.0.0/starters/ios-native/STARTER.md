# iOS Native (SwiftUI)

- Technology: Swift 6.4 / SwiftUI, native iOS (no cross-platform framework)
- Platforms: iOS 17.0+, iPhone and iPad (`TARGETED_DEVICE_FAMILY = 1,2`)
- Requires: Xcode 27.1 with an iOS Simulator runtime; network access once to resolve Swift packages (Alamofire)
- Identifiers to rename: project, target, scheme, module and display name (`StarterApp`), and the bundle ID base in `Config/Identity.xcconfig`. **Never rename by hand**: the creation command does it everywhere.

Includes Dev/Staging/Production builds, modular Swift packages (`Packages/AppCore`, `Packages/AppFeatures`), typed feature flags, Alamofire networking, an example feature, and AI rules (`CLAUDE.md`, `AI/`, `.claude/`). See `README.md` and `AI/workflows.md` in this folder.

## Creation command

Run from this starter folder:

```bash
./Scripts/create-project.sh --name "<Project Name>" --org <reverse-dns org, e.g. com.mycompany> --output <temp dir that does not exist yet>
```

- `--name` is normalized to ASCII UpperCamelCase (`Cafe Spot` → `CafeSpot`). The bundle ID base becomes `<org>.<lowercased name>`; override it with `--bundle-id-base`.
- The script copies the starter, drops template-only files, renames everything, runs `git init`, then `make validate`, `make build ENV=dev` and `make test ENV=dev`. Add `--skip-checks` only if no simulator is available, and say so in the implementation report.
- It refuses an existing `--output` directory, so always generate into a fresh temporary directory, never into the project itself.

## Moving the result into the AI Studio project

The project already exists (it holds `docs/`, `.swstudio/`, `AI_STATUS.md`, `README.md` and its own git repository). From the generated temp directory:

1. Do **not** copy its `.git` (the project already has one) or its `README.md` (merge useful sections into the project README by hand).
2. Copy everything else into the project root without overwriting any existing file.
3. Delete the temp directory, then run `make build ENV=dev` and `make test ENV=dev` in the project.

## Commands

Copy into `docs/spec/commands.yaml` at `architecture`. Run from the project root after the creation command. There is no `run`: the Human runs the app from Xcode or the Simulator.

```yaml
schema_version: 1
platforms:
  ios:
    test: make test ENV=dev
    lint: make validate
    build: make build ENV=dev
    package: make archive ENV=production
```

**Accessibility and performance (D-095).** Add when the requirements ask for them:

- `a11y`: a UI test that opens each main screen and calls `try app.performAccessibilityAudit()` (iOS 17+; contrast, Dynamic Type, hit regions, labels), collecting each issue in the audit handler into `{ "violations": [{ "id", "impact", "nodes" }] }` written to `$SWSTUDIO_CHECK_OUT`, run with `make test-ui ENV=dev` restricted to that test.
- `distribute`: `make archive ENV=production` then `xcrun altool --upload-app -f <ipa> -t ios --apiKey $ASC_KEY_ID --apiIssuer $ASC_ISSUER_ID` (an App Store Connect API key the Human provides), or `fastlane pilot upload`.
- `screens`: a UI test that opens each designed screen and state and saves `XCUIScreen.main.screenshot().pngRepresentation` as `<screen>-<state>.png` into `$SWSTUDIO_CHECK_OUT` (same names as `docs/spec/design/screens/`).
- `perf`: `XCTApplicationLaunchMetric` and `XCTMemoryMetric` in a UI test (`measure(metrics:)`), plus the archived app's size, written as `{ "metrics": { "startup_ms": …, "memory_mb": …, "app_size_mb": … } }`.

## Design tokens

Generate the theme from `docs/spec/design/tokens.json`; never type colors, spacing or radii by hand.

- `Packages/AppCore/Sources/CoreUI/Theme/Tokens.swift`: colors (light and dark through asset catalog colors or dynamic `UIColor`), spacing, radius and type scale as static constants, used by every view.
- Start the file with `// Generated from docs/spec/design/tokens.json. Do not edit by hand.` When the tokens change, regenerate it in the same change.

## CI

`.github/workflows/validate.yml` (kept by the creation command): validate, build every environment, unit tests, and optional UI smoke tests. Keep it and make it pass.

## Acceptance channel

`human-acceptance` gets a **TestFlight** build: `make archive ENV=production DEVELOPMENT_TEAM=<team>` (or `ALLOW_NONPROD_ARCHIVE=1` for an internal Staging build), then upload with Xcode or Transporter. The Human owns the Apple Developer account, the App Store Connect record, signing and the upload.

## Do not copy by hand

Copying this folder directly would bring along `Tools/`, the template-only files `IMPLEMENTATION_REPORT.md` and `IOS_AI_STARTER_TEMPLATE_PLAN.md`, and any local build output. The creation command already excludes all of them.

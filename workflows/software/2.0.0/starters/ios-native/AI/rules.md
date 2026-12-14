# Rules

## Conventions

- Names: types UpperCamelCase; feature targets `Feature<Name>`; flag case = lowerCamel name (`notes`).
  All generated names are ASCII, no spaces, no diacritics.
- Never hardcode the bundle ID or app name in Swift; read `Bundle.main`.
- User-facing strings go in the target's `Localizable.xcstrings` (`Text("…", bundle: .module)` in packages).
  English is the source language; add Vietnamese (`vi`) translations for new strings.
- Use system components (`List`, `Form`, `ContentUnavailableView`, `ProgressView`) and text styles so Dynamic
  Type, dark mode and VoiceOver work. Add `accessibilityIdentifier` to elements UI tests use.
- No new third-party dependency, generic abstraction, coordinator, or "for later" code without approval.
- Secrets never go in `AppConfig-*.json`, xcconfig or source. Client config holds identifiers and URLs only.
- `.xcconfig` treats `//` as a comment: keep URLs in JSON.
- Privacy: update `StarterApp/PrivacyInfo.xcprivacy` when the app tracks users, collects data or uses
  required-reason APIs (UserDefaults, file timestamps, disk space, boot time). `ITSAppUsesNonExemptEncryption`
  is `NO` in `Config/Shared.xcconfig` (HTTPS only); change it only with a documented reason.

## Testing

- Unit tests: Swift Testing in each package's `Tests/` folder, run with `make test ENV=dev`
  (xcodebuild on an iOS Simulator; never `swift test` for app packages).
- UI tests: XCTest in `StarterAppUITests/`; feature-owned tests in `StarterAppUITests/Features/<Name>UITests.swift`.
  Launch through `launchApp(flags:)` (adds `-UITestDisableAnimations`, Debug only) so iPad simulators do not stall.
- Tests never call a live backend: use `HTTPClient` stubs or in-memory repositories.
- Flag-dependent core tests iterate `FeatureFlag.allCases`, so they work with any set of features.
- New logic gets tests for success, failure, empty and cancellation where they apply. No coverage targets.

## Definition of done

1. `make validate` passes.
2. `make build ENV=dev` passes without new warnings (and staging/production when config or identity changed).
3. `make test ENV=dev` passes; `make test-ui ENV=dev` when UI or navigation changed.
4. Docs in `AI/` still describe the code.
5. The report lists the commands actually run and their results. Never claim a check that did not run.
<!-- TEMPLATE-ONLY BEGIN -->
6. Template repository only: when `Tools/`, `Scripts/`, `.claude/` or TEMPLATE-ONLY blocks change, also run
   `make test-generator` and `make sample` (CI runs both).
<!-- TEMPLATE-ONLY END -->

## Ask before

Changing architecture or module boundaries, adding a framework, changing the deployment target or platforms,
changing signing/release/archive behaviour, deleting data or files outside the task.

## Host notes

If tests hang with DerivedData on an external volume, macOS is waiting for a privacy prompt (removable-volume
access). Allow it, or run `make test DERIVED_DATA=/path/on/internal/disk`.

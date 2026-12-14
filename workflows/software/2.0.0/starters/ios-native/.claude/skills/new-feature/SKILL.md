---
name: new-feature
description: Add a new flag-gated feature module to StarterApp (scaffold with Scripts/create-feature.sh, then Domain/Data/UI, dependency injection and tests). Use when the user asks for a new screen, feature or module.
---

# New feature

Rules: `AI/architecture.md` (modules, layers) and "Create a feature" in `AI/workflows.md`.

1. Pick the feature name from the request. The script normalizes it (ASCII UpperCamelCase, no diacritics), e.g.
   `"Hồ Sơ"` → `FeatureHoSo`, flag `hoSo`.
2. Scaffold — never create targets, flags or registrations by hand:
   ```bash
   ./Scripts/create-feature.sh "<Name>"
   ```
   It registers the feature in `Packages/AppFeatures/Package.swift`, `FeatureFlag`, `StarterApp/AppContainer.swift`,
   every `AppConfig-*.json` (on in Dev/Staging, off in Production), the unit test plan, and creates
   `StarterAppUITests/Features/<Name>UITests.swift`.
3. Implement inside `Packages/AppFeatures/Sources/Feature<Name>/` only:
   - `Domain/`: entities + repository protocol (no SwiftUI, no networking).
   - `Data/`: in-memory repository first; an HTTP repository through `HTTPClient` (`CoreNetworking`) when an API
     exists. If `FeatureExample` still exists, `Data/RemoteNoteRepository.swift` is the reference; otherwise follow
     "Networking" in `AI/architecture.md`.
   - `UI/`: `@Observable @MainActor` view model with `LoadState`, SwiftUI views, strings in `Resources/Localizable.xcstrings`
     (English + Vietnamese), `accessibilityIdentifier` on elements UI tests use.
4. Inject dependencies by editing only this feature's line in the `GENERATED FEATURES` block of `AppContainer.swift`.
   Never import another feature; move shared contracts to AppCore and ask first.
5. Tests: view model (success, failure, empty, cancellation), repository; extend `<Name>UITests.swift` for the main flow.
   To iterate on one suite: `make test ENV=dev ONLY_TESTING=Feature<Name>Tests` (asks for permission).
6. Run the `verify` skill (including `make test-ui`).

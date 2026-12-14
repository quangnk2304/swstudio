# Workflows

<!-- TEMPLATE-ONLY BEGIN -->
## Create a new project (template only)

Never rename the template by hand. From the template root:

```bash
./Scripts/create-project.sh --name "Ghi Chú Nhanh" --org com.mycompany --output ../GhiChuNhanh
```

- `--name` is normalized to ASCII UpperCamelCase without spaces or diacritics (`GhiChuNhanh`); that name becomes
  the project, target, scheme, module and display name. Bundle ID base: `<org>.<lowercased name>`
  (override with `--bundle-id-base`). Invalid names (leading digit, Swift keyword, reserved) are refused.
- The script copies the template, removes template-only files, renames everything, runs `git init`,
  `make validate`, `make build ENV=dev`, `make test ENV=dev` and reports failures. `--skip-checks` skips the last three.
- Then work inside the new directory. Usually: remove the example (`./Scripts/remove-feature.sh Example`) and add
  the app's own features.
<!-- TEMPLATE-ONLY END -->

## Create a feature

```bash
./Scripts/create-feature.sh "Hồ Sơ"      # -> FeatureHoSo, flag hoSo
make build ENV=dev && make test ENV=dev
```

The script creates `Sources/Feature<Name>/{UI,Resources}`, `Tests/Feature<Name>Tests`,
`StarterAppUITests/Features/<Name>UITests.swift`, and registers the feature in `Packages/AppFeatures/Package.swift`,
`FeatureFlag`, `AppContainer.swift`, every `AppConfig-*.json` (on in Dev/Staging, off in Production) and
`TestPlans/StarterApp.xctestplan`. Then build the feature: add `Domain/` and `Data/` as needed, inject dependencies
from `AppContainer` by editing the feature's registration line, and add tests.

## Modify a feature

1. Read `AI/architecture.md` and the feature's folder; find its tests.
2. Change only that feature (and `AppContainer` if its dependencies change).
3. Update or add tests; run the definition of done in `AI/rules.md`.

## Remove a feature

```bash
./Scripts/remove-feature.sh Example
make build ENV=dev && make test ENV=dev
```

Refuses if any code outside the feature (and its generated registration lines) references it, or if its folders
have uncommitted changes (`--force` overrides only the latter). Removes sources, tests, UI tests, flag, config
entries, registration and test plan entry. It never touches app data on devices.

## Replace the sample auth provider

1. Implement a new `AuthService` (see "Auth" in `AI/architecture.md`): own backend in `FeatureAuth/Data/`, or
   Firebase in a separate optional package (ask before adding the dependency).
2. Change only the Auth registration line in `AppContainer.swift`, e.g.
   `AuthFeature(service: RemoteAuthService(client: httpClient))` (drop `loginHint`).
3. Test the new service with a stub `HTTPClient` (success, 401, network error, sign out, restore); keep
   `AuthUITests` passing with a test account or a launch-environment stub.
4. Turn on `auth` in `AppConfig-Production.json` when sign-in is required in production.

## Fix a bug

1. Reproduce with a failing test (view model, repository or `HTTPClient` stub) before editing.
2. Fix the root cause in the lowest responsible layer.
3. Run the definition of done. Report the failing test before and passing after.

## Add a platform (macOS, tvOS, visionOS)

1. Ask for approval (new target and deployment strategy).
2. Add the platform to `platforms:` in both `Package.swift` files; make sure every package compiles for it
   (guard UIKit-only APIs with `#if os(...)` or `canImport`).
3. Add a new app target with its own xcconfig files (copy the layered structure, new bundle ID suffix) and a
   platform-specific root view; reuse `AppContainer` logic and features' Domain/Data layers.
4. Add schemes and extend `validate.sh` and CI for the new destinations. Never add a target that does not build.

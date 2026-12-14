# Architecture

## Modules

```text
StarterApp (app target)      composition root, navigation, registry
├── AppFeatures (package)    one target per feature: FeatureHome, FeatureSettings, FeatureExample, ...
│   └── each depends on AppCore CoreUI + CoreNetworking only
└── AppCore (package)
    ├── CoreConfig           AppEnvironment, FeatureFlag, ConfigSnapshot, AppConfigStore, RemoteConfigProviding
    ├── CoreNetworking       HTTPClient protocol + AlamofireHTTPClient (only place that imports Alamofire)
    └── CoreUI               LoadState, LoadStateView, FeatureEntryPoint
```

Allowed dependencies (checked by `Scripts/validate.sh modules`):

- App target → any AppCore product and the `AppFeatures` product.
- Feature → `CoreUI`, `CoreNetworking` (protocol `HTTPClient` only, never Alamofire). **Never another feature.**
- AppCore → never a feature. `CoreConfig` and `CoreUI` never import `CoreNetworking`.
- Shared contracts needed by two features move into an AppCore module, not into a feature.
- `CoreDomain` does not exist yet; create it only when a real shared domain contract appears.

## Layers inside a feature

`Sources/Feature<Name>/`:

- `Domain/` — entities and repository/service protocols. No SwiftUI, no networking.
- `Data/` — concrete repositories and mapping. HTTP repositories take an injected `HTTPClient`, map DTOs to domain
  entities inside `Data/`, and are tested with a stub `HTTPClient`. FeatureExample (removable) shows both
  `InMemoryNoteRepository` (default, no backend) and `RemoteNoteRepository`; `AppContainer` picks one.
- `UI/` — SwiftUI views, `@Observable @MainActor` view models, `<Name>Feature: FeatureEntryPoint`.

Views render and forward actions; view models own state (`LoadState`), cancellation and errors; repositories are
injected. Use cases only for complex, reused business operations.

## Composition and navigation

- `StarterApp/AppContainer.swift` builds every concrete dependency (`AppConfigStore`, `HTTPClient`, repositories)
  and registers features explicitly inside the `GENERATED FEATURE` marker blocks. No reflection or string lookup.
- A feature is visible when it is compiled, registered and its `FeatureFlag` is on. Flags are never authorization.
- `AppRouter` holds the selected `AppRoute`; it is the only cross-feature navigation. `RootView` is a
  `NavigationSplitView` (sidebar on iPad, stack on iPhone).

## Environments and configuration

- One app target, schemes `StarterApp-Dev|Staging|Production`, configurations `Debug-<Env>` / `Release-<Env>`.
- xcconfig layers: `Config/Identity.xcconfig` → `Shared` → `Modes/<Mode>` → `Environments/<Env>`.
  `Identity.xcconfig` owns bundle ID base, display name and deployment target.
- Bundle IDs `<base>.dev`, `<base>.staging`, `<base>`; display names `<Name>Dev`, `<Name>Staging`, `<Name>`.
- `Config/` is a synchronized folder in Xcode with **no target membership**: every file there is visible and
  editable in the navigator, none is copied into the app. Targets point at `Config/Builds/*.xcconfig` as base
  configurations.
- `Config/Resources/AppConfig/AppConfig-<Env>.json` (API URL, flag defaults) is copied into the bundle as
  `AppConfig.json` by the "Copy Environment Resources" build phase, which rejects invalid or mismatched files.
- The environment is fixed at build time (`APP_ENVIRONMENT` in Info.plist). No runtime switch, no `#if DEBUG`
  environment detection. Remote config may only change flags.
- In Debug builds `FEATURE_FLAGS_OVERRIDE=flag=true,other=false` (launch environment) overrides flags for UI tests.

## Auth (FeatureAuth, sample)

- `AuthService` protocol (Domain): `currentUser()`, `signIn(email:password:)`, `signOut()`, typed `AuthError`.
  `CredentialsCheck` validates input before the provider is called; the provider stays the authority.
- `DummyAuthService` (Data): one demo account, in-memory session (signed out on relaunch). Registered in
  `AppContainer` with a login hint showing the demo credentials.
- `AuthSession` (`@Observable @MainActor`): `checking → signedOut ⇄ signedIn(user)`, shared by the login gate and
  the Account screen. `AuthFeature.gate(_:)` shows `LoginView` until signed in; `RootView` applies the gate only
  when `container.activeAuth` is non-nil (feature registered and flag `auth` on). The sidebar entry is Account
  (user info, Sign Out).
- Flag `auth`: on in Dev/Staging, off in Production by default; turn it on in `AppConfig-Production.json` when the
  app really requires sign-in. The flag only decides whether the login screen is shown; it is not authorization —
  the backend must enforce access.
- UI tests start with `auth=false` (see `launchApp` in `StarterAppUITests/UITestSupport.swift`); `AuthUITests` opt in.
- Removing Auth: delete the `activeAuth` gate in `RootView`, its `import FeatureAuth` and `activeAuth` in
  `AppContainer` first (outside the generated blocks), then `./Scripts/remove-feature.sh Auth`.

Replacing the dummy provider (only the registration line in `AppContainer` changes):

- **Own backend:** add `Data/RemoteAuthService.swift` conforming to `AuthService`: `POST auth/login` through the
  injected `HTTPClient`, map `401` to `.invalidCredentials` and transport errors to `.network`, store the token in the
  Keychain (`kSecClassGenericPassword`, not UserDefaults), restore it in `currentUser()`, delete it in `signOut()`.
  Attach the token to API calls with a small `HTTPClient` decorator in the app that adds the `Authorization` header;
  features keep depending on `HTTPClient` only. Never put client secrets in `AppConfig-*.json`.
- **Firebase Authentication:** add an optional local package (e.g. `Integrations/FirebaseAuthAdapter`) that depends
  on FirebaseAuth and on `AppFeatures`' `FeatureAuth` domain types, with `FirebaseAuthService: AuthService` using
  `Auth.auth().signIn(withEmail:password:)`, `currentUser` and `signOut()`. Link it only in apps that use Firebase,
  call `FirebaseApp.configure()` in `AppEntry`, and add per-environment `GoogleService-Info-<Env>.plist` handling
  as planned for v1.1 (copy only the selected file, validate `BUNDLE_ID`). Ask before adding the dependency.
- Update `StarterApp/PrivacyInfo.xcprivacy` if the provider collects data (e.g. email address for app functionality).

## Networking

`AlamofireHTTPClient` retries only idempotent requests (GET/PUT/DELETE) on timeout, transport errors and
502/503/504, up to `maxRetries` (default 1), waiting `retryDelay × attempt` (default 500 ms). Cancelling the task
cancels the request and any pending retry. Logs contain method, path and status only.

## Concurrency

Swift 6 language mode, complete checking, no default actor isolation. View models and `AppConfigStore` are
`@MainActor`; repositories are actors or `Sendable`; networking uses `async throws(HTTPError)` and honours task
cancellation. No `@unchecked Sendable`, `nonisolated(unsafe)` or `@preconcurrency` to silence errors.

## Platforms

iPhone and iPad only. To add macOS/tvOS/visionOS see `AI/workflows.md` → "Add a platform".

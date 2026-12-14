---
name: add-flag-provider
description: Connect remote feature flags to Firebase Remote Config, a JSON URL, or a new provider (LaunchDarkly, Supabase, custom API) by implementing RemoteFlagSource. Use when a project needs remote flags or changes flag backend.
---

# Remote flag provider

The app picks the source in `buildRemoteFlagSource` in
`apps/app/lib/src/bootstrap.dart` from `remoteFlags.provider` of the
flavor (`config/flavors.yaml`).

## JSON URL (no SDK)
Set `provider: json` and `url:` for the flavor, `melos run flavors`.
The file is a flat object: `{"auth.enabled": true, "home.banner": "Hi"}`.

## Firebase Remote Config
1. Ask the user to create Firebase projects per flavor and run
   `flutterfire configure` for each (they own the credentials). Keep the
   generated `firebase_options_<flavor>.dart` in `apps/app/lib/`.
2. `cd apps/app && flutter pub add firebase_core 'feature_flags_firebase:{"path":"../../packages/feature_flags_firebase"}'`.
3. In `main.dart` call `Firebase.initializeApp(options: ...)` for the
   current flavor before `configureDependencies`.
4. In `buildRemoteFlagSource`, return `FirebaseRemoteFlagSource(minimumFetchInterval: config.remoteFlagTtl)`
   for `RemoteFlagProvider.firebase`, and remove the `UnsupportedError`.
   Update the app test that expects the error.
5. Set `provider: firebase` for the flavors, `melos run flavors`,
   `melos run verify:full` (native builds pull the SDK).

## New provider
1. Create `packages/feature_flags_<provider>/` implementing
   `RemoteFlagSource` (`fetch()` throws on failure; `updates` streams
   realtime changes or is empty). Test it with a mocked client like
   `feature_flags_firebase`.
2. Add the enum value to `RemoteFlagProvider` in
   `packages/core/lib/src/config/app_config.dart` and to `providers` in
   `tool/src/flavors.dart`, then a case in `buildRemoteFlagSource`.
3. `melos run verify`.

---
name: self-test
description: Self-test after implementing a feature - run verify, the integration flow on a simulator/emulator, then launch the dev app and check screenshots of the changed screens. Use after finishing UI work or when the user asks to test, self-test, or check the app.
---

# Self-test

1. `melos run verify`. Fix every failure first.
2. Make sure the main flow in `apps/app/integration_test/app_flow_test.dart`
   covers the new screens (find widgets by `Key('<feature>_<element>')`).
   Use in-memory stores and `FakeRemoteFlagSource` with `*.mock_api: true`
   so the run is deterministic.
3. Boot a device: `xcrun simctl list devices booted` (iOS) or
   `flutter devices`. Run `melos run test:e2e`. With more than one device
   booted, use `E2E_DEVICE=<udid> melos run test:e2e`.
4. Visual check of the dev build on the simulator:
   ```bash
   cd apps/app
   flutter build ios --debug --simulator --flavor dev --dart-define-from-file=../../config/dev.json
   xcrun simctl install <udid> build/ios/iphonesimulator/Runner.app
   xcrun simctl launch <udid> <dev bundleId from config/flavors.yaml>
   xcrun simctl io <udid> screenshot /tmp/<screen>.png
   ```
   The app opens at login. To skip typing (simulator tools often cannot
   type into Flutter fields): tap the flag icon, switch on
   `auth.dev_auto_login`, then relaunch with `xcrun simctl terminate` and
   `launch`. The dev build signs in with the mock API by itself, and the
   session survives later launches. Open each changed screen and take a screenshot.
   Then switch theme and language in Settings and take them again.
   For error states, turn the feature's `*.mock_api` off in the debug flag
   menu (flag icon) and restart. The real API URL is fake in the
   template, so you get the network error screen.
   If you still cannot reach a screen, say so and rely on the integration
   test plus widget tests for it.
5. Report what was run and what passed, with screenshots of the changed
   screens. Name anything you could not check.

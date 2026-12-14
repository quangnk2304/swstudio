---
name: env-config
description: Change per-environment configuration (app name, bundle id / application id, API base URL, remote flag provider, default flags) or add/remove a flavor beyond dev/stg/prod. Use when the user mentions environment, flavor, staging, base URL, bundle id or app name.
---

# Environment config

Single source: `config/flavors.yaml`. Never edit the generated files
(`config/<flavor>.json`, the gradle FLAVORS block, `ios/Flutter/Flavors/*`,
`.vscode/launch.json`).

1. Edit the flavor's fields. Ids must be reverse-DNS, flavor names
   lowercase.
2. `melos run flavors`.
3. New value that Dart code needs (e.g. a Sentry DSN): add it to the YAML
   parsing and `renderDartDefines` in `tool/src/flavors.dart`, the field
   and parsing in `AppConfig` (`packages/core`), and tests on both sides.
   Secrets do not go in the YAML: read them from CI env and pass
   `--dart-define` at build time.
4. **Add a flavor**: add a block in the YAML and run `melos run flavors`.
   It creates Xcode build configurations and schemes through
   `tool/ios/setup_flavors.rb` (needs the `xcodeproj` gem from CocoaPods).
   Add the flavor to `Flavor` in `app_config.dart` and to CI.
   **Remove a flavor**: delete the block and its enum value. Then
   delete its schemes and build configurations in Xcode by hand. The
   script only adds.
5. `melos run verify`, then `melos run build:smoke` (Android + iOS dev).

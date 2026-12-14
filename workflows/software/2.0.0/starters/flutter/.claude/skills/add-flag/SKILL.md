---
name: add-flag
description: Add a feature flag that can be toggled locally (flavors.yaml, debug menu) and remotely (JSON or Firebase). Use when the user wants to switch behavior on/off, gate a feature, run an experiment or kill-switch.
---

# Add a feature flag

1. Declare it in the owning module file (`lib/src/<feature>_module.dart`):
   ```dart
   const myFlag = FeatureFlag('<feature>.<name>', false, description: '...');
   ```
   Types: `bool`, `int`, `double`, `String`, `Map<String, Object?>`.
   Key format `<feature>.<snake_name>`, the same key everywhere.
   Add `remote: false` when a remote config must never change it
   (security gates, mock APIs, anything that weakens checks).
2. Add it to the module's `flags` list (debug menu) and export it from
   `lib/<feature>.dart` if other packages need it.
3. Read it:
   - gate the whole feature: return it from `enabledFlag`.
   - in widgets: `context.di<FlagService>().isEnabled(myFlag)` or
     `StreamBuilder(stream: flags.watch(myFlag), ...)` to react live.
   - in DI factories: `di<FlagService>().value(myFlag)` (applies on restart).
4. Defaults per environment: `flags:` under each flavor in
   `config/flavors.yaml`, then `melos run flavors`.
5. Remote: add the same key to the JSON file or Firebase console. String
   values from Firebase are coerced to the flag type.
6. Test both values (use `FlagService(store: InMemoryKeyValueStore(),
   allowOverrides: true)` and `setOverride`). `melos run verify`.

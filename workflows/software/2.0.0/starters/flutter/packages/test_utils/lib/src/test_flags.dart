import 'package:feature_flags/feature_flags.dart';

import 'package:test_utils/src/in_memory_stores.dart';

/// A ready [FlagService] for widget tests, overrides allowed:
///
/// ```dart
/// final flags = await testFlags({'reader.enabled': false});
/// di.registerSingleton(flags);
/// ```
Future<FlagService> testFlags([Map<String, Object?> values = const {}]) async {
  final flags = FlagService(
    store: InMemoryKeyValueStore(),
    localDefaults: values,
    allowOverrides: true,
  );
  await flags.init();
  return flags;
}

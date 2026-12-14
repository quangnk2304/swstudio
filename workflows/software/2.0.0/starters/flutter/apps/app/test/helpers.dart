import 'package:app/src/bootstrap.dart';
import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:test_utils/test_utils.dart';

AppConfig testConfig({Flavor flavor = Flavor.dev}) => AppConfig(
  flavor: flavor,
  appName: 'Test App',
  apiBaseUrl: 'https://api.test',
);

/// Fresh container wired like production, with in-memory storage.
Future<GetIt> testDi({
  AppConfig? config,
  List<FeatureModule> modules = const [],
  FakeRemoteFlagSource? remote,
}) async {
  final di = GetIt.asNewInstance();
  await configureDependencies(
    di,
    config: config ?? testConfig(),
    modules: modules,
    keyValueStore: InMemoryKeyValueStore(),
    secureStore: InMemorySecureStore(),
    remoteFlagSource: remote ?? FakeRemoteFlagSource(),
  );
  return di;
}

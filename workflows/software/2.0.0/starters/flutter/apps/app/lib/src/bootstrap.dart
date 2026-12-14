import 'dart:async';

import 'package:core/core.dart';
import 'package:core_network/core_network.dart';
import 'package:core_storage/core_storage.dart';
import 'package:feature_flags/feature_flags.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/foundation.dart';

final _log = Logger('app');

/// dev logs everything (HTTP included), stg info and up, prod warnings.
/// Release builds still print to the device log, so stg must stay quiet.
void setupLogging(AppConfig config) {
  Logger.root.level = switch (config.flavor) {
    Flavor.dev => Level.ALL,
    Flavor.stg => Level.INFO,
    Flavor.prod => Level.WARNING,
  };
  Bloc.observer = const _LogBlocObserver();
  Logger.root.onRecord.listen((r) {
    debugPrint(
      '${r.level.name} ${r.loggerName}: ${r.message}'
      '${r.error != null ? ' | ${r.error}' : ''}',
    );
  });
  // Crash reporting (Crashlytics, Sentry) hooks in here.
  FlutterError.onError = (details) {
    _log.severe(details.exceptionAsString(), details.exception, details.stack);
    FlutterError.presentError(details);
  };
  PlatformDispatcher.instance.onError = (error, stack) {
    _log.severe('Uncaught error', error, stack);
    return true;
  };
}

class _LogBlocObserver extends BlocObserver {
  const new();

  @override
  void onError(BlocBase<dynamic> bloc, Object error, StackTrace stackTrace) {
    _log.severe('${bloc.runtimeType} failed', error, stackTrace);
    super.onError(bloc, error, stackTrace);
  }
}

/// iOS keeps Keychain items after uninstall while preferences are wiped,
/// so a reinstall would silently reuse the previous user's tokens.
Future<void> resetSecureStoreOnFreshInstall(
  KeyValueStore store,
  SecureStore secure,
) async {
  const marker = 'app.installed';
  try {
    if (await store.getString(marker) != null) return;
    await secure.delete(StorageKeys.accessToken);
    await secure.delete(StorageKeys.refreshToken);
    await store.setString(marker, '1');
  } on Exception catch (e) {
    _log.warning('Fresh install check failed', e);
  }
}

/// Registers shared services, then every feature module.
/// Parameters other than [config] and [modules] exist for tests.
Future<void> configureDependencies(
  GetIt di, {
  required AppConfig config,
  required List<FeatureModule> modules,
  KeyValueStore? keyValueStore,
  SecureStore? secureStore,
  RemoteFlagSource? remoteFlagSource,
}) async {
  final store = keyValueStore ?? SharedPrefsKeyValueStore();
  final secure = secureStore ?? SecureStoreImpl();
  await resetSecureStoreOnFreshInstall(store, secure);
  final flags = FlagService(
    store: store,
    remote: remoteFlagSource ?? buildRemoteFlagSource(config),
    localDefaults: config.localFlags,
    allowOverrides: !config.isProd,
  );
  await flags.init();

  final session = SessionEvents();
  di
    ..registerSingleton(config)
    ..registerSingleton(session, dispose: (s) => s.dispose())
    ..registerSingleton(AppearanceController())
    ..registerSingleton(store)
    ..registerSingleton(secure)
    ..registerSingleton(flags, dispose: (f) => f.dispose())
    ..registerLazySingleton(
      () => createDio(
        baseUrl: config.apiBaseUrl,
        tokenProvider: () => secure.read(StorageKeys.accessToken),
        refreshToken: () => di.isRegistered<SessionRefresher>()
            ? di<SessionRefresher>().refresh()
            : Future.value(),
        onUnauthorized: session.reportUnauthorized,
        logBodies: config.flavor == Flavor.dev,
      ),
    );

  final registry = FeatureRegistry(modules, flags);
  di.registerSingleton(registry);
  registry.registerAll(di);
  await registry.initEnabled(di);
}

RemoteFlagSource buildRemoteFlagSource(AppConfig config) =>
    switch (config.remoteFlagProvider) {
      RemoteFlagProvider.none => const NoopRemoteFlagSource(),
      RemoteFlagProvider.json => JsonRemoteFlagSource(
        url: config.remoteFlagUrl,
      ),
      // shortcut: Firebase is not wired by default so projects without it
      // skip the native SDK. To enable, add feature_flags_firebase and
      // return FirebaseRemoteFlagSource() here (see /add-flag-provider).
      RemoteFlagProvider.firebase => throw UnsupportedError(
        'Remote flag provider "firebase" is not wired. '
        'Add package feature_flags_firebase and register it in '
        'buildRemoteFlagSource.',
      ),
    };

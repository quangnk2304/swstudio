import 'dart:async';

import 'package:feature_flags/feature_flags.dart';
import 'package:feature_kit/src/nav_entry.dart';
import 'package:flutter/foundation.dart';
import 'package:get_it/get_it.dart';
import 'package:go_router/go_router.dart';

/// A feature's single entry point, exported from `lib/<feature>.dart`.
///
/// Register it in `apps/app/lib/features.dart`. The shell calls
/// [registerDependencies] for every module at startup and mounts [routes]
/// only while [enabledFlag] is on.
abstract class FeatureModule {
  const new();

  /// Unique, matches the package name (e.g. `auth`).
  String get name;

  /// Gates the whole feature. Null means always on.
  FeatureFlag<bool>? get enabledFlag => null;

  /// Every flag the feature reads, listed in the debug flag menu.
  List<FeatureFlag<Object>> get flags => [?enabledFlag];

  /// Register data sources, repositories, use cases and blocs. Prefer
  /// `registerLazySingleton` / `registerFactory` so disabled features cost
  /// nothing.
  void registerDependencies(GetIt di) {}

  /// Async startup work after every module registered, before the first
  /// frame (restore a session, load saved preferences). Keep it fast.
  Future<void> init(GetIt di) async {}

  /// Top-level routes. Paths start with `/<name>` except the home feature.
  List<RouteBase> get routes => const [];

  /// Entries other features (e.g. home) can show as navigation.
  List<NavEntry> get navEntries => const [];

  /// App-wide redirect such as an auth guard. Return null to allow.
  /// The first module returning a location wins.
  GoRouterRedirect? get redirect => null;

  /// Re-runs [redirect] when it notifies (e.g. session changes).
  Listenable? get refreshListenable => null;
}

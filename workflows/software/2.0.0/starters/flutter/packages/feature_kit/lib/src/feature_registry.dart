import 'dart:async';

import 'package:core/core.dart';
import 'package:feature_flags/feature_flags.dart';
import 'package:feature_kit/src/feature_module.dart';
import 'package:feature_kit/src/nav_entry.dart';
import 'package:flutter/widgets.dart';
import 'package:get_it/get_it.dart';
import 'package:go_router/go_router.dart';

final _log = Logger('feature_kit');

/// Holds all modules and answers which ones are on right now.
class FeatureRegistry {
  new(List<FeatureModule> modules, this._flags)
    : modules = List.unmodifiable(modules) {
    _checkUnique(modules.map((m) => m.name), 'module name');
    _checkUnique(allFlags.map((f) => f.key), 'flag key');
  }

  final List<FeatureModule> modules;
  final FlagService _flags;

  List<FeatureFlag<Object>> get allFlags => [
    for (final m in modules) ...m.flags,
  ];

  bool isEnabled(FeatureModule module) {
    final flag = module.enabledFlag;
    return flag == null || _flags.isEnabled(flag);
  }

  List<FeatureModule> get enabled => modules.where(isEnabled).toList();

  List<RouteBase> get routes => [for (final m in enabled) ...m.routes];

  List<NavEntry> get navEntries => [for (final m in enabled) ...m.navEntries];

  /// Combined redirect of enabled modules, for `GoRouter.redirect`.
  Future<String?> redirect(BuildContext context, GoRouterState state) async {
    for (final m in enabled) {
      final location = await m.redirect?.call(context, state);
      if (location != null) return location;
    }
    return null;
  }

  Listenable get refreshListenable =>
      Listenable.merge([for (final m in enabled) ?m.refreshListenable]);

  final _initialized = <String>{};

  /// Runs [FeatureModule.init] once for each enabled module not yet
  /// initialized. Call at startup and again when flags enable a module.
  /// A slow or failing init is logged and skipped: one feature must never
  /// keep the app from starting.
  Future<void> initEnabled(
    GetIt di, {
    Duration timeout = const Duration(seconds: 8),
  }) async {
    for (final m in enabled) {
      if (!_initialized.add(m.name)) continue;
      try {
        await m.init(di).timeout(timeout);
      } on Object catch (e, s) {
        _log.severe('init of ${m.name} failed or timed out', e, s);
      }
    }
  }

  void registerAll(GetIt di) {
    for (final m in modules) {
      m.registerDependencies(di);
    }
  }

  static void _checkUnique(Iterable<String> values, String what) {
    final seen = <String>{};
    for (final v in values) {
      if (!seen.add(v)) throw StateError('Duplicate $what "$v"');
    }
  }
}

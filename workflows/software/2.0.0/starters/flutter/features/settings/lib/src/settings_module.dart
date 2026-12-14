import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';
import 'package:settings/src/data/repositories/settings_repository_impl.dart';
import 'package:settings/src/domain/repositories/settings_repository.dart';
import 'package:settings/src/domain/usecases/load_settings.dart';
import 'package:settings/src/domain/usecases/save_settings.dart';
import 'package:settings/src/presentation/bloc/settings_bloc.dart';
import 'package:settings/src/presentation/bloc/settings_event.dart';
import 'package:settings/src/presentation/pages/settings_page.dart';

const FeatureFlag<bool> settingsEnabled = FeatureFlag(
  'settings.enabled',
  true,
  description: 'Settings screen',
);

abstract final class SettingsRoutes {
  static const settings = '/settings';
}

class SettingsModule extends FeatureModule {
  @override
  String get name => 'settings';

  @override
  FeatureFlag<bool> get enabledFlag => settingsEnabled;

  @override
  void registerDependencies(GetIt di) {
    di
      ..registerLazySingleton<SettingsRepository>(
        () => SettingsRepositoryImpl(di<KeyValueStore>()),
      )
      ..registerFactory(() => LoadSettings(di()))
      ..registerFactory(() => SaveSettings(di()))
      ..registerLazySingleton(
        () => SettingsBloc(di(), di(), di<AppearanceController>()),
        dispose: (c) => c.close(),
      );
  }

  /// Saved theme and language apply before the first frame.
  @override
  Future<void> init(GetIt di) async {
    final bloc = di<SettingsBloc>()..add(const SettingsEvent.loadRequested());
    await bloc.stream.firstWhere((s) => s.status == LoadStatus.ready);
  }

  @override
  List<RouteBase> get routes => [
    GoRoute(
      path: SettingsRoutes.settings,
      builder: (_, _) => const SettingsPage(),
    ),
  ];

  @override
  List<NavEntry> get navEntries => [
    NavEntry(
      path: SettingsRoutes.settings,
      icon: Icons.settings_outlined,
      label: (context) => context.l10n.settings_title,
    ),
  ];
}

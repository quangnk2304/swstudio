import 'package:bloc_test/bloc_test.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:settings/src/data/repositories/settings_repository_impl.dart';
import 'package:settings/src/domain/entities/app_settings.dart';
import 'package:settings/src/domain/usecases/load_settings.dart';
import 'package:settings/src/domain/usecases/save_settings.dart';
import 'package:settings/src/presentation/bloc/settings_bloc.dart';
import 'package:settings/src/presentation/bloc/settings_event.dart';
import 'package:settings/src/presentation/bloc/settings_state.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  late InMemoryKeyValueStore store;
  late AppearanceController appearance;

  setUp(() {
    store = InMemoryKeyValueStore();
    appearance = AppearanceController();
  });

  SettingsBloc build() {
    final repo = SettingsRepositoryImpl(store);
    return SettingsBloc(LoadSettings(repo), SaveSettings(repo), appearance);
  }

  blocTest<SettingsBloc, SettingsState>(
    'changes are persisted and pushed to appearance',
    build: build,
    act: (b) => b
      ..add(const SettingsEvent.themeChanged(ThemePreference.dark))
      ..add(const SettingsEvent.languageChanged('vi')),
    expect: () => const [
      SettingsState(
        status: LoadStatus.ready,
        settings: AppSettings(theme: ThemePreference.dark),
      ),
      SettingsState(
        status: LoadStatus.ready,
        settings: AppSettings(theme: ThemePreference.dark, languageCode: 'vi'),
      ),
    ],
    verify: (_) {
      expect(
        appearance.value,
        const Appearance(themeMode: ThemeMode.dark, locale: Locale('vi')),
      );
      expect(store.values[SettingsRepositoryImpl.key], contains('"vi"'));
    },
  );

  blocTest<SettingsBloc, SettingsState>(
    'load applies saved settings and marks loaded',
    setUp: () => store.values[SettingsRepositoryImpl.key] =
        '{"theme":"light","languageCode":null}',
    build: build,
    act: (b) => b.add(const SettingsEvent.loadRequested()),
    expect: () => const [
      SettingsState(
        status: LoadStatus.ready,
        settings: AppSettings(theme: ThemePreference.light),
      ),
    ],
    verify: (_) => expect(appearance.value.themeMode, ThemeMode.light),
  );

  blocTest<SettingsBloc, SettingsState>(
    'load with nothing saved still emits loaded defaults',
    build: build,
    act: (b) => b.add(const SettingsEvent.loadRequested()),
    expect: () => const [SettingsState(status: LoadStatus.ready)],
  );
}

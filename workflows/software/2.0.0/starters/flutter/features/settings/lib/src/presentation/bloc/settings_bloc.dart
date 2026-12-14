import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:settings/src/domain/entities/app_settings.dart';
import 'package:settings/src/domain/usecases/load_settings.dart';
import 'package:settings/src/domain/usecases/save_settings.dart';
import 'package:settings/src/presentation/bloc/settings_event.dart';
import 'package:settings/src/presentation/bloc/settings_state.dart';

/// Holds settings and mirrors them into the shell's [AppearanceController].
class SettingsBloc extends Bloc<SettingsEvent, SettingsState> {
  new(this._load, this._save, this._appearance) : super(const SettingsState()) {
    on<SettingsLoadRequested>(_onLoadRequested);
    on<SettingsThemeChanged>(
      (e, emit) => _update(state.settings.copyWith(theme: e.theme), emit),
    );
    on<SettingsLanguageChanged>(
      (e, emit) =>
          _update(state.settings.copyWith(languageCode: e.languageCode), emit),
    );
  }

  final LoadSettings _load;
  final SaveSettings _save;
  final AppearanceController _appearance;

  Future<void> _onLoadRequested(
    SettingsLoadRequested event,
    Emitter<SettingsState> emit,
  ) async => _apply(await _load(), emit);

  Future<void> _update(AppSettings next, Emitter<SettingsState> emit) async {
    _apply(next, emit);
    await _save(next);
  }

  void _apply(AppSettings s, Emitter<SettingsState> emit) {
    emit(SettingsState(status: LoadStatus.ready, settings: s));
    _appearance.value = Appearance(
      themeMode: switch (s.theme) {
        ThemePreference.system => ThemeMode.system,
        ThemePreference.light => ThemeMode.light,
        ThemePreference.dark => ThemeMode.dark,
      },
      locale: s.languageCode == null ? null : Locale(s.languageCode!),
    );
  }
}

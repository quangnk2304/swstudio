import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:settings/src/domain/entities/app_settings.dart';

part 'settings_event.freezed.dart';

@freezed
sealed class SettingsEvent with _$SettingsEvent {
  const factory loadRequested() = SettingsLoadRequested;
  const factory themeChanged(ThemePreference theme) = SettingsThemeChanged;
  const factory languageChanged(String? languageCode) = SettingsLanguageChanged;
}

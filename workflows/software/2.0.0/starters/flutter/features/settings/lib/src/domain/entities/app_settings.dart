import 'package:freezed_annotation/freezed_annotation.dart';

part 'app_settings.freezed.dart';

enum ThemePreference { system, light, dark }

@freezed
abstract class AppSettings with _$AppSettings {
  const factory({
    @Default(ThemePreference.system) ThemePreference theme,

    /// Null follows the device language.
    String? languageCode,
  }) = _AppSettings;
}

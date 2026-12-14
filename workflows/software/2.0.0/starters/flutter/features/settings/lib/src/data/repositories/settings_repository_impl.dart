import 'dart:convert';

import 'package:core/core.dart';
import 'package:settings/src/domain/entities/app_settings.dart';
import 'package:settings/src/domain/repositories/settings_repository.dart';

class SettingsRepositoryImpl implements SettingsRepository {
  const new(this._store);

  static const key = 'settings.app';

  final KeyValueStore _store;

  @override
  Future<AppSettings> load() async {
    try {
      final raw = await _store.getString(key);
      if (raw == null) return const AppSettings();
      final json = jsonDecode(raw) as Map<String, dynamic>;
      return AppSettings(
        theme:
            ThemePreference.values.asNameMap()[json['theme']] ??
            ThemePreference.system,
        languageCode: json['languageCode'] as String?,
      );
    } on Object {
      return const AppSettings();
    }
  }

  @override
  Future<Result<void>> save(AppSettings settings) async {
    try {
      await _store.setString(
        key,
        jsonEncode({
          'theme': settings.theme.name,
          'languageCode': settings.languageCode,
        }),
      );
      return const Ok(null);
    } on Object catch (e) {
      return Err(CacheFailure('Could not save settings', cause: e));
    }
  }
}

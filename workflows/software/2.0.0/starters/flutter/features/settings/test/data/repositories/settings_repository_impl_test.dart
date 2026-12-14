import 'package:flutter_test/flutter_test.dart';
import 'package:settings/src/data/repositories/settings_repository_impl.dart';
import 'package:settings/src/domain/entities/app_settings.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  test('defaults when nothing saved', () async {
    final repo = SettingsRepositoryImpl(InMemoryKeyValueStore());
    expect(await repo.load(), const AppSettings());
  });

  test('round trips saved settings', () async {
    final repo = SettingsRepositoryImpl(InMemoryKeyValueStore());
    const s = AppSettings(theme: ThemePreference.light, languageCode: 'vi');
    await repo.save(s);
    expect(await repo.load(), s);
  });

  test('corrupt or unknown data falls back to defaults', () async {
    final store = InMemoryKeyValueStore({SettingsRepositoryImpl.key: '{x'});
    expect(await SettingsRepositoryImpl(store).load(), const AppSettings());
    store.values[SettingsRepositoryImpl.key] = '{"theme":"neon"}';
    expect(
      (await SettingsRepositoryImpl(store).load()).theme,
      ThemePreference.system,
    );
  });
}

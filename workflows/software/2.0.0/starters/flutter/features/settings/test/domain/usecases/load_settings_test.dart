import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:settings/src/domain/entities/app_settings.dart';
import 'package:settings/src/domain/usecases/load_settings.dart';

import '../../mocks.dart';

void main() {
  test('delegates to repository', () async {
    final repo = MockSettingsRepository();
    const s = AppSettings(theme: ThemePreference.dark);
    when(repo.load).thenAnswer((_) async => s);
    expect(await LoadSettings(repo)(), s);
  });
}

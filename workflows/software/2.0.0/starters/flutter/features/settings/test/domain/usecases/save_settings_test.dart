import 'package:core/core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:settings/src/domain/entities/app_settings.dart';
import 'package:settings/src/domain/usecases/save_settings.dart';

import '../../mocks.dart';

void main() {
  test('delegates to repository', () async {
    final repo = MockSettingsRepository();
    const s = AppSettings(languageCode: 'vi');
    when(() => repo.save(s)).thenAnswer((_) async => const Ok(null));
    expect((await SaveSettings(repo)(s)).isOk, isTrue);
  });
}

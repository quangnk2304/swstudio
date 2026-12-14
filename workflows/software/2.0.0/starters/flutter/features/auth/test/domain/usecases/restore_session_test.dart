import 'package:auth/src/domain/usecases/restore_session.dart';
import 'package:core/core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  test('delegates to repository', () async {
    final repo = MockAuthRepository();
    when(repo.restoreSession).thenAnswer((_) async => const Ok(testUser));
    expect(await RestoreSession(repo)(), const Ok(testUser));
  });
}

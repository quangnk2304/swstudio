import 'package:auth/src/domain/usecases/logout.dart';
import 'package:core/core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  test('delegates to repository', () async {
    final repo = MockAuthRepository();
    when(repo.logout).thenAnswer((_) async => const Ok(null));
    expect((await Logout(repo)()).isOk, isTrue);
    verify(repo.logout).called(1);
  });
}

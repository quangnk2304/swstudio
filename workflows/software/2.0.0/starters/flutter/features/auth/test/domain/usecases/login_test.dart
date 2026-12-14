import 'package:auth/src/domain/usecases/login.dart';
import 'package:core/core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  late MockAuthRepository repo;
  late Login login;

  setUp(() {
    repo = MockAuthRepository();
    login = Login(repo);
  });

  test('trims email and delegates to repository', () async {
    when(() => repo.login(email: 'a@b.co', password: 'pw'))
        .thenAnswer((_) async => const Ok(testUser));
    expect(await login(email: '  a@b.co ', password: 'pw'), const Ok(testUser));
  });

  test('rejects empty input without calling repository', () async {
    final result = await login(email: ' ', password: '');
    expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
    verifyZeroInteractions(repo);
  });
}

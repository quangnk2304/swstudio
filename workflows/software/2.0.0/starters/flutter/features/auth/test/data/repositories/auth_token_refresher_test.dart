import 'package:auth/src/data/datasources/auth_local_data_source.dart';
import 'package:auth/src/data/models/token_response_dto.dart';
import 'package:auth/src/data/repositories/auth_token_refresher.dart';
import 'package:core/core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:test_utils/test_utils.dart';

import '../../mocks.dart';

void main() {
  late MockAuthRemote remote;
  late InMemorySecureStore secure;
  late AuthTokenRefresher refresher;

  setUp(() {
    remote = MockAuthRemote();
    secure = InMemorySecureStore();
    refresher = AuthTokenRefresher(
      remote,
      AuthLocalDataSource(secure, InMemoryKeyValueStore()),
    );
  });

  test('no refresh token means no network call', () async {
    expect(await refresher.refresh(), isNull);
    verifyNever(() => remote.refresh(any()));
  });

  test('saves and returns the new tokens', () async {
    secure.values[StorageKeys.refreshToken] = 'r1';
    when(() => remote.refresh('r1')).thenAnswer(
      (_) async =>
          const TokenResponseDto(accessToken: 'a2', refreshToken: 'r2'),
    );
    expect(await refresher.refresh(), 'a2');
    expect(secure.values[StorageKeys.accessToken], 'a2');
    expect(secure.values[StorageKeys.refreshToken], 'r2');
  });

  test('rejected refresh returns null', () async {
    secure.values[StorageKeys.refreshToken] = 'r1';
    when(() => remote.refresh('r1')).thenThrow(dioError(401));
    expect(await refresher.refresh(), isNull);
  });
}

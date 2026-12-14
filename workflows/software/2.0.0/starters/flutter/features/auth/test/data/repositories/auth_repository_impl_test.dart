import 'package:auth/src/data/datasources/auth_local_data_source.dart';
import 'package:auth/src/data/models/login_response_dto.dart';
import 'package:auth/src/data/models/user_dto.dart';
import 'package:auth/src/data/repositories/auth_repository_impl.dart';
import 'package:core/core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:test_utils/test_utils.dart';

import '../../mocks.dart';

void main() {
  late MockAuthRemote remote;
  late InMemorySecureStore secure;
  late InMemoryKeyValueStore store;
  late AuthRepositoryImpl repo;

  const userDto = UserDto(id: '1', email: 'a@b.co', name: 'a');

  setUp(() {
    remote = MockAuthRemote();
    secure = InMemorySecureStore();
    store = InMemoryKeyValueStore();
    repo = AuthRepositoryImpl(remote, AuthLocalDataSource(secure, store));
  });

  Future<void> signIn() async {
    secure.values[StorageKeys.accessToken] = 't';
    await AuthLocalDataSource(secure, store).saveUser(userDto);
  }

  group('login', () {
    test('saves tokens and user', () async {
      when(() => remote.login('a@b.co', 'pw')).thenAnswer(
        (_) async => const LoginResponseDto(
          accessToken: 't',
          refreshToken: 'r',
          user: userDto,
        ),
      );
      expect(
        await repo.login(email: 'a@b.co', password: 'pw'),
        const Ok(testUser),
      );
      expect(secure.values[StorageKeys.accessToken], 't');
      expect(secure.values[StorageKeys.refreshToken], 'r');
      expect(store.values[AuthLocalDataSource.userKey], isNotNull);
    });

    test('401 maps to UnauthorizedFailure and saves nothing', () async {
      when(() => remote.login(any(), any())).thenThrow(dioError(401));
      final r = await repo.login(email: 'a@b.co', password: 'x');
      expect(r.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
      expect(secure.values, isEmpty);
    });
  });

  test('logout clears local session even when server fails', () async {
    await signIn();
    when(remote.logout).thenThrow(offline());
    expect((await repo.logout()).isOk, isTrue);
    expect(secure.values, isEmpty);
    expect(store.values, isEmpty);
  });

  test('expired session logout skips the server', () async {
    await signIn();
    expect((await repo.logout(notifyServer: false)).isOk, isTrue);
    verifyNever(remote.logout);
    expect(secure.values, isEmpty);
  });

  test(
    'restore turns storage errors into a failure instead of throwing',
    () async {
      final broken = AuthRepositoryImpl(
        remote,
        AuthLocalDataSource(_BrokenSecureStore(), store),
      );
      final r = await broken.restoreSession();
      expect(r.fold((f) => f, (_) => null), isA<CacheFailure>());
    },
  );

  test(
    'login turns storage errors into a failure instead of throwing',
    () async {
      when(() => remote.login(any(), any())).thenAnswer(
        (_) async => const LoginResponseDto(accessToken: 't', user: userDto),
      );
      final broken = AuthRepositoryImpl(
        remote,
        AuthLocalDataSource(_BrokenSecureStore(), store),
      );
      final r = await broken.login(email: 'a@b.co', password: 'pw');
      expect(r.isOk, isFalse);
    },
  );

  group('restoreSession', () {
    test('no token is signed out without network call', () async {
      expect(await repo.restoreSession(), const Ok<Object?>(null));
      verifyNever(remote.me);
    });

    test('valid token returns fresh user', () async {
      await signIn();
      when(remote.me).thenAnswer((_) async => userDto);
      expect(await repo.restoreSession(), const Ok(testUser));
    });

    test('expired token clears session', () async {
      await signIn();
      when(remote.me).thenThrow(dioError(401));
      expect(await repo.restoreSession(), const Ok<Object?>(null));
      expect(secure.values, isEmpty);
    });

    test('offline falls back to cached user', () async {
      await signIn();
      when(remote.me).thenThrow(offline());
      expect(await repo.restoreSession(), const Ok(testUser));
    });

    test('offline without cache returns the failure', () async {
      secure.values[StorageKeys.accessToken] = 't';
      when(remote.me).thenThrow(offline());
      final r = await repo.restoreSession();
      expect(r.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });
  });
}

class _BrokenSecureStore implements SecureStore {
  @override
  Future<String?> read(String key) async => throw Exception('keychain');

  @override
  Future<void> write(String key, String value) async =>
      throw Exception('keychain');

  @override
  Future<void> delete(String key) async => throw Exception('keychain');
}

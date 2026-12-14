import 'package:auth/src/presentation/bloc/auth_bloc.dart';
import 'package:auth/src/presentation/bloc/auth_event.dart';
import 'package:auth/src/presentation/bloc/auth_state.dart';
import 'package:bloc_test/bloc_test.dart';
import 'package:core/core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  late MockRestoreSession restore;
  late MockLogout logout;
  late SessionEvents events;

  setUp(() {
    restore = MockRestoreSession();
    logout = MockLogout();
    events = SessionEvents();
    when(() => logout(notifyServer: any(named: 'notifyServer')))
        .thenAnswer((_) async => const Ok(null));
  });

  AuthBloc build() =>
      AuthBloc(restoreSession: restore, logout: logout, sessionEvents: events);

  blocTest<AuthBloc, AuthState>(
    'restore with saved user is authenticated',
    setUp: () =>
        when(() => restore()).thenAnswer((_) async => const Ok(testUser)),
    build: build,
    act: (b) => b.add(const AuthEvent.restoreRequested()),
    expect: () => [const AuthState.authenticated(testUser)],
  );

  blocTest<AuthBloc, AuthState>(
    'restore without user or with error is unauthenticated',
    setUp: () =>
        when(() => restore())
            .thenAnswer((_) async => const Err(NetworkFailure())),
    build: build,
    act: (b) => b.add(const AuthEvent.restoreRequested()),
    expect: () => [const AuthState.unauthenticated()],
  );

  blocTest<AuthBloc, AuthState>(
    'loggedIn authenticates',
    build: build,
    act: (b) => b.add(const AuthEvent.loggedIn(testUser)),
    expect: () => [const AuthState.authenticated(testUser)],
  );

  blocTest<AuthBloc, AuthState>(
    'logout clears the session',
    build: build,
    seed: () => const AuthState.authenticated(testUser),
    act: (b) => b.add(const AuthEvent.logoutRequested()),
    expect: () => [const AuthState.unauthenticated()],
    verify: (_) => verify(() => logout()).called(1),
  );

  blocTest<AuthBloc, AuthState>(
    'unauthorized while signed in expires the session locally',
    build: build,
    seed: () => const AuthState.authenticated(testUser),
    act: (_) => events.reportUnauthorized(),
    wait: Duration.zero,
    expect: () => [const AuthState.unauthenticated()],
    verify: (_) => verify(() => logout(notifyServer: false)).called(1),
  );

  blocTest<AuthBloc, AuthState>(
    'unauthorized while signed out or restoring is ignored (no loop)',
    build: build,
    act: (_) {
      for (var i = 0; i < 5; i++) {
        events.reportUnauthorized();
      }
    },
    wait: Duration.zero,
    expect: () => <AuthState>[],
    verify: (_) =>
        verifyNever(() => logout(notifyServer: any(named: 'notifyServer'))),
  );

  blocTest<AuthBloc, AuthState>(
    'a burst of 401s signs out once',
    build: build,
    seed: () => const AuthState.authenticated(testUser),
    act: (_) {
      for (var i = 0; i < 5; i++) {
        events.reportUnauthorized();
      }
    },
    wait: const Duration(milliseconds: 10),
    expect: () => [const AuthState.unauthenticated()],
    verify: (_) => verify(() => logout(notifyServer: false)).called(1),
  );
}

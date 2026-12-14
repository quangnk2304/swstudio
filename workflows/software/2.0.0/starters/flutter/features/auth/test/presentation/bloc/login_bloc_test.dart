import 'package:auth/src/presentation/bloc/auth_bloc.dart';
import 'package:auth/src/presentation/bloc/auth_state.dart';
import 'package:auth/src/presentation/bloc/login_bloc.dart';
import 'package:auth/src/presentation/bloc/login_event.dart';
import 'package:auth/src/presentation/bloc/login_state.dart';
import 'package:bloc_test/bloc_test.dart';
import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  late MockLogin login;
  late AuthBloc auth;

  setUp(() {
    login = MockLogin();
    auth = AuthBloc(
      restoreSession: MockRestoreSession(),
      logout: MockLogout(),
      sessionEvents: SessionEvents(),
    );
  });

  blocTest<LoginBloc, LoginState>(
    'success marks session authenticated',
    setUp: () =>
        when(() => login(email: 'a@b.co', password: 'pw'))
            .thenAnswer((_) async => const Ok(testUser)),
    build: () => LoginBloc(login, auth),
    act: (b) =>
        b.add(const LoginEvent.submitted(email: 'a@b.co', password: 'pw')),
    expect: () => const [
      LoginState(status: LoadStatus.loading),
      LoginState(status: LoadStatus.ready),
    ],
    verify: (_) async {
      await Future<void>.delayed(Duration.zero);
      expect(auth.state, const AuthState.authenticated(testUser));
    },
  );

  blocTest<LoginBloc, LoginState>(
    'failure keeps the failure for the view',
    setUp: () => when(
      () => login(
        email: any(named: 'email'),
        password: any(named: 'password'),
      ),
    ).thenAnswer((_) async => const Err(UnauthorizedFailure())),
    build: () => LoginBloc(login, auth),
    act: (b) =>
        b.add(const LoginEvent.submitted(email: 'a@b.co', password: 'x')),
    expect: () => const [
      LoginState(status: LoadStatus.loading),
      LoginState(status: LoadStatus.failure, failure: UnauthorizedFailure()),
    ],
  );
}

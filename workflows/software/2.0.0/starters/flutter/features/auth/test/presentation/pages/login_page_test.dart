import 'package:auth/src/presentation/bloc/login_bloc.dart';
import 'package:auth/src/presentation/bloc/login_event.dart';
import 'package:auth/src/presentation/bloc/login_state.dart';
import 'package:auth/src/presentation/pages/login_page.dart';
import 'package:bloc_test/bloc_test.dart';
import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:l10n/l10n.dart';
import 'package:mocktail/mocktail.dart';

class _MockLoginBloc extends MockBloc<LoginEvent, LoginState>
    implements LoginBloc;

void main() {
  late _MockLoginBloc bloc;

  setUpAll(
    () => registerFallbackValue(
      const LoginEvent.submitted(email: '', password: ''),
    ),
  );

  setUp(() {
    bloc = _MockLoginBloc();
    when(() => bloc.state).thenReturn(const LoginState());
  });

  Future<void> pump(
    WidgetTester tester, {
    LoginPage page = const LoginPage(),
  }) async {
    final di = GetIt.asNewInstance()..registerFactory<LoginBloc>(() => bloc);
    await tester.pumpWidget(
      RepositoryProvider.value(
        value: di,
        child: MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          home: page,
        ),
      ),
    );
  }

  testWidgets('validates before submitting', (tester) async {
    await pump(tester);
    await tester.tap(find.byKey(const Key('login_submit')));
    await tester.pump();
    expect(find.text('Enter a valid email'), findsOneWidget);
    expect(find.text('Enter your password'), findsOneWidget);
    verifyNever(() => bloc.add(any()));
  });

  testWidgets('submits valid input', (tester) async {
    await pump(tester);
    await tester.enterText(find.byKey(const Key('login_email')), 'a@b.co');
    await tester.enterText(find.byKey(const Key('login_password')), 'pw');
    await tester.tap(find.byKey(const Key('login_submit')));
    verify(
      () =>
          bloc.add(const LoginEvent.submitted(email: 'a@b.co', password: 'pw')),
    ).called(1);
  });

  testWidgets('shows invalid credentials for 401', (tester) async {
    when(() => bloc.state).thenReturn(
      const LoginState(
        status: LoadStatus.failure,
        failure: UnauthorizedFailure(),
      ),
    );
    await pump(tester);
    expect(find.text('Wrong email or password'), findsOneWidget);
  });

  testWidgets('dev auto-login submits the given credentials once', (
    tester,
  ) async {
    await pump(
      tester,
      page: const LoginPage(autoLogin: (email: 'dev@x.dev', password: 'pw')),
    );
    verify(
      () => bloc.add(
        const LoginEvent.submitted(email: 'dev@x.dev', password: 'pw'),
      ),
    ).called(1);
  });
}

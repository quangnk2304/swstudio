import 'package:app/features.dart';
import 'package:app/src/app.dart';
import 'package:app/src/bootstrap.dart';
import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:test_utils/test_utils.dart';

/// Self-test of the main user flow on a device or simulator:
/// `melos run test:e2e` (dev flavor, mock APIs, in-memory storage).
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('sign in, add a todo, sign out', (tester) async {
    final di = GetIt.asNewInstance();
    await configureDependencies(
      di,
      config: AppConfig.fromEnvironment(),
      modules: featureModules,
      keyValueStore: InMemoryKeyValueStore(),
      secureStore: InMemorySecureStore(),
      remoteFlagSource: FakeRemoteFlagSource({
        'auth.mock_api': true,
        'example_crud.mock_api': true,
      }),
    );
    await tester.pumpWidget(App(di: di));
    await tester.pumpAndSettle();

    // Guard sends signed-out users to login.
    expect(find.byKey(const Key('login_submit')), findsOneWidget);
    await tester.enterText(find.byKey(const Key('login_email')), 'qa@test.dev');
    await tester.enterText(find.byKey(const Key('login_password')), 'password');
    await tester.tap(find.byKey(const Key('login_submit')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('nav_/todos')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('todos_add')));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('todos_title_field')),
      'From e2e',
    );
    await tester.tap(find.byKey(const Key('todos_save')));
    await tester.pumpAndSettle();
    expect(find.text('From e2e'), findsOneWidget);

    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('nav_/auth/account')));
    await tester.pumpAndSettle();
    expect(find.text('qa@test.dev'), findsOneWidget);
    await tester.tap(find.byKey(const Key('account_sign_out')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('login_submit')), findsOneWidget);
  });
}

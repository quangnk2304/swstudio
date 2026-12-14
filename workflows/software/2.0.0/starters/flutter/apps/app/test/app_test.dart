import 'package:app/src/app.dart';
import 'package:app/src/bootstrap.dart';
import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'helpers.dart';

const FeatureFlag<bool> _flag = FeatureFlag(
  'demo.enabled',
  true,
  description: 'Demo screen',
);

class _DemoModule extends FeatureModule {
  @override
  String get name => 'demo';

  @override
  FeatureFlag<bool> get enabledFlag => _flag;

  @override
  List<RouteBase> get routes => [
    GoRoute(path: '/demo', builder: (_, _) => const Text('Demo page')),
  ];
}

void main() {
  testWidgets('dev shows flavor banner and shell home', (tester) async {
    await tester.pumpWidget(App(di: await testDi()));
    await tester.pumpAndSettle();
    expect(find.text('Test App'), findsOneWidget);
    expect(tester.widget<Banner>(find.byType(Banner)).message, 'DEV');
    expect(find.text('Feature flags'), findsOneWidget);
  });

  testWidgets('prod hides banner and debug menu', (tester) async {
    final di = await testDi(config: testConfig(flavor: Flavor.prod));
    await tester.pumpWidget(App(di: di));
    await tester.pumpAndSettle();
    expect(find.byType(Banner), findsNothing);
    expect(find.text('Feature flags'), findsNothing);
    expect(di<FlagService>().allowOverrides, isFalse);
  });

  testWidgets('debug menu toggles a feature on and off', (tester) async {
    final di = await testDi(modules: [_DemoModule()]);
    await tester.pumpWidget(App(di: di));
    await tester.pumpAndSettle();
    expect(find.textContaining('demo'), findsOneWidget);

    await tester.tap(find.text('Feature flags'));
    await tester.pumpAndSettle();
    expect(find.text('demo.enabled'), findsOneWidget);
    await tester.tap(find.byType(Switch));
    await tester.pumpAndSettle();

    expect(di<FlagService>().isEnabled(_flag), isFalse);
    expect(di<FeatureRegistry>().routes, isEmpty);
    expect(find.textContaining('overridden'), findsOneWidget);
  });

  testWidgets('disabled feature route shows not found', (tester) async {
    final di = await testDi(modules: [_DemoModule()]);
    await di<FlagService>().setOverride(_flag, false);
    await tester.pumpWidget(App(di: di));
    await tester.pumpAndSettle();
    GoRouter.of(tester.element(find.byType(Scaffold).first)).go('/demo');
    await tester.pumpAndSettle();
    expect(find.text('Demo page'), findsNothing);
    expect(find.text('Page not found'), findsOneWidget);
  });

  test('firebase provider fails loudly until wired', () {
    expect(
      () => buildRemoteFlagSource(
        const AppConfig(
          flavor: Flavor.dev,
          appName: 'a',
          apiBaseUrl: 'https://x',
          remoteFlagProvider: RemoteFlagProvider.firebase,
        ),
      ),
      throwsUnsupportedError,
    );
  });
}

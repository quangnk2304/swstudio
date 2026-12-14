import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:home/home.dart';
import 'package:l10n/l10n.dart';
import 'package:test_utils/test_utils.dart';

class _Other extends FeatureModule {
  @override
  String get name => 'other';

  @override
  List<RouteBase> get routes => [
    GoRoute(path: '/other', builder: (_, _) => const Text('Other page')),
  ];

  @override
  List<NavEntry> get navEntries => [
    NavEntry(path: '/other', icon: Icons.star, label: (_) => 'Other'),
  ];
}

void main() {
  testWidgets('lists entries and navigates', (tester) async {
    final flags = await testFlags();
    final registry = FeatureRegistry([HomeModule(), _Other()], flags);
    final di = GetIt.asNewInstance()
      ..registerSingleton(
        const AppConfig(
          flavor: Flavor.dev,
          appName: 'Demo',
          apiBaseUrl: 'https://x',
        ),
      )
      ..registerSingleton(registry);
    await tester.pumpWidget(
      RepositoryProvider.value(
        value: di,
        child: MaterialApp.router(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          routerConfig: GoRouter(routes: registry.routes),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Demo'), findsOneWidget);
    await tester.tap(find.text('Other'));
    await tester.pumpAndSettle();
    expect(find.text('Other page'), findsOneWidget);
  });
}

import 'dart:async';

import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:test_utils/test_utils.dart';

const FeatureFlag<bool> _flag = FeatureFlag('a.enabled', true);

Widget _blank(BuildContext _, GoRouterState _) => const SizedBox();

class _A extends FeatureModule {
  @override
  String get name => 'a';

  @override
  FeatureFlag<bool> get enabledFlag => _flag;

  @override
  void registerDependencies(GetIt di) => di.registerSingleton<String>('a');

  @override
  List<RouteBase> get routes => [GoRoute(path: '/a', builder: _blank)];
}

class _B extends FeatureModule {
  int inits = 0;

  @override
  String get name => 'b';

  @override
  Future<void> init(GetIt di) async => inits++;

  @override
  List<NavEntry> get navEntries => [
    NavEntry(path: '/b', icon: const IconData(0), label: (_) => 'B'),
  ];

  @override
  GoRouterRedirect get redirect =>
      (_, state) => state.matchedLocation == '/a' ? '/b' : null;

  @override
  List<RouteBase> get routes => [GoRoute(path: '/b', builder: _blank)];
}

void main() {
  late FlagService flags;

  setUp(() async {
    flags = FlagService(store: InMemoryKeyValueStore(), allowOverrides: true);
    await flags.init();
  });

  test('disabled module routes are dropped, dependencies stay', () async {
    final registry = FeatureRegistry([_A(), _B()], flags);
    expect(registry.routes.length, 2);

    await flags.setOverride(_flag, false);
    expect(registry.enabled.map((m) => m.name), ['b']);
    expect(registry.routes.length, 1);

    final di = GetIt.asNewInstance();
    registry.registerAll(di);
    expect(di<String>(), 'a');
  });

  test('collects flags and rejects duplicates', () {
    expect(FeatureRegistry([_A(), _B()], flags).allFlags, [_flag]);
    expect(() => FeatureRegistry([_A(), _A()], flags), throwsStateError);
  });

  testWidgets('redirect, nav entries and init come from modules', (
    tester,
  ) async {
    final b = _B();
    final registry = FeatureRegistry([_A(), b], flags);
    final di = GetIt.asNewInstance();
    await registry.initEnabled(di);
    await registry.initEnabled(di);
    expect(b.inits, 1);
    expect(registry.navEntries.single.path, '/b');

    final router = GoRouter(
      routes: registry.routes,
      redirect: registry.redirect,
      initialLocation: '/a',
    );
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    await tester.pumpAndSettle();
    expect(router.routerDelegate.currentConfiguration.uri.path, '/b');
  });

  test('init skips disabled, survives failures and timeouts', () async {
    await flags.setOverride(_flag, false);
    final slow = _Slow();
    final registry = FeatureRegistry([_A(), _Broken(), slow], flags);
    final di = GetIt.asNewInstance();
    await registry.initEnabled(di, timeout: const Duration(milliseconds: 50));
    expect(slow.started, isTrue);

    // Enabling a module later initializes it then.
    await flags.setOverride(_flag, true);
    await registry.initEnabled(di);
  });
}

class _Broken extends FeatureModule {
  @override
  String get name => 'broken';

  @override
  Future<void> init(GetIt di) async => throw Exception('boom');
}

class _Slow extends FeatureModule {
  bool started = false;

  @override
  String get name => 'slow';

  @override
  Future<void> init(GetIt di) {
    started = true;
    return Completer<void>().future;
  }
}

import 'dart:async';

import 'package:app/src/router.dart';
import 'package:core/core.dart';
import 'package:core_ui/core_ui.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

class App extends StatefulWidget {
  const new({required this.di, super.key});

  final GetIt di;

  @override
  State<App> createState() => _AppState();
}

class _AppState extends State<App> {
  late final AppConfig _config = widget.di<AppConfig>();
  late final FeatureRegistry _registry = widget.di<FeatureRegistry>();
  late GoRouter _router = buildRouter(registry: _registry, config: _config);
  late Set<String> _enabled = _enabledNames();
  StreamSubscription<void>? _flagSub;
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    final flags = widget.di<FlagService>();
    _flagSub = flags.changes.listen((_) => _onFlags());
    // Pick up remote flag changes when the user comes back to the app.
    _lifecycle = AppLifecycleListener(
      onResume: () => unawaited(flags.refreshIfStale(_config.remoteFlagTtl)),
    );
  }

  Set<String> _enabledNames() => {for (final m in _registry.enabled) m.name};

  /// Rebuilds routes when a feature is switched on or off, keeping the
  /// current location when it still exists.
  void _onFlags() {
    final enabled = _enabledNames();
    if (setEquals(enabled, _enabled)) return;
    // A module switched on at runtime still needs its startup work.
    unawaited(_registry.initEnabled(widget.di));
    final old = _router;
    setState(() {
      _enabled = enabled;
      _router = buildRouter(
        registry: _registry,
        config: _config,
        initialLocation: old.routerDelegate.currentConfiguration.uri.toString(),
      );
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => old.dispose());
  }

  @override
  void dispose() {
    unawaited(_flagSub?.cancel());
    _lifecycle.dispose();
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepositoryProvider.value(
    value: widget.di,
    child: ValueListenableBuilder(
      valueListenable: widget.di<AppearanceController>(),
      builder: (context, appearance, _) => _materialApp(appearance),
    ),
  );

  Widget _materialApp(Appearance appearance) => MaterialApp.router(
    title: _config.appName,
    theme: AppTheme.light(),
    darkTheme: AppTheme.dark(),
    themeMode: appearance.themeMode,
    locale: appearance.locale,
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    routerConfig: _router,
    debugShowCheckedModeBanner: false,
    builder: (context, child) => _config.isProd
        ? child!
        : Banner(
            message: _config.flavor.name.toUpperCase(),
            location: BannerLocation.topEnd,
            child: child,
          ),
  );
}

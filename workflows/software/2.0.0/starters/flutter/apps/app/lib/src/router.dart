import 'package:app/src/debug/debug_flags_page.dart';
import 'package:app/src/shell_home_page.dart';
import 'package:core/core.dart';
import 'package:core_ui/core_ui.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

abstract final class AppRoutes {
  static const String home = ShellRoutes.home;
  static const String debugFlags = ShellRoutes.debugFlags;
}

/// Routes come from enabled modules. A disabled feature's paths fall into
/// `GoRouter.errorBuilder` so deep links cannot reach it.
GoRouter buildRouter({
  required FeatureRegistry registry,
  required AppConfig config,
  String initialLocation = AppRoutes.home,
}) {
  final featureRoutes = registry.routes;
  final hasHome = featureRoutes.whereType<GoRoute>().any(
    (r) => r.path == AppRoutes.home,
  );
  return GoRouter(
    initialLocation: initialLocation,
    redirect: registry.redirect,
    refreshListenable: registry.refreshListenable,
    routes: [
      if (!hasHome)
        GoRoute(path: AppRoutes.home, builder: (_, _) => const ShellHomePage()),
      ...featureRoutes,
      if (!config.isProd)
        GoRoute(
          path: AppRoutes.debugFlags,
          builder: (_, _) => const DebugFlagsPage(),
        ),
    ],
    errorBuilder: (context, state) => Scaffold(
      appBar: AppBar(),
      body: ErrorView(message: context.l10n.error_not_found),
    ),
  );
}

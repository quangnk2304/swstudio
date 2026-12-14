import 'package:core_ui/core_ui.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

/// Shown instead of a blank screen when startup throws (bad config,
/// storage failure). Details only in debug builds.
class StartupErrorApp extends StatelessWidget {
  const new({required this.error, required this.onRetry, super.key});

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => MaterialApp(
    theme: AppTheme.light(),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    debugShowCheckedModeBanner: false,
    home: Builder(
      builder: (context) => Scaffold(
        body: ErrorView(
          message: kDebugMode
              ? '${context.l10n.error_startup}\n\n$error'
              : context.l10n.error_startup,
          onRetry: onRetry,
        ),
      ),
    ),
  );
}

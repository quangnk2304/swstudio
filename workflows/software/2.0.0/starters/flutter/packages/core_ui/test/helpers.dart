import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

/// Wraps [child] with theme-independent localization for widget tests.
Widget localized(Widget child, {Locale locale = const Locale('en')}) =>
    Localizations(
      locale: locale,
      delegates: AppLocalizations.localizationsDelegates,
      child: child,
    );

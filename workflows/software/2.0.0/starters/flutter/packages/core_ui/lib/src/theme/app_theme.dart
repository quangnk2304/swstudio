import 'package:core_ui/src/theme/app_colors.dart';
import 'package:core_ui/src/theme/tokens.dart';
import 'package:flutter/material.dart';

/// Material 3 theme from one seed color. Change [seed] per project brand.
abstract final class AppTheme {
  static const seed = Color(0xFF3F51B5);

  static ThemeData light({Color seedColor = seed}) =>
      _build(Brightness.light, seedColor, AppColors.light);

  static ThemeData dark({Color seedColor = seed}) =>
      _build(Brightness.dark, seedColor, AppColors.dark);

  static ThemeData _build(Brightness b, Color seedColor, AppColors colors) {
    final scheme = ColorScheme.fromSeed(seedColor: seedColor, brightness: b);
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(AppRadius.md),
    );
    return ThemeData(
      colorScheme: scheme,
      extensions: [colors],
      inputDecorationTheme: InputDecorationTheme(
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppRadius.sm),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size.fromHeight(48),
          shape: shape,
        ),
      ),
      cardTheme: CardThemeData(shape: shape),
    );
  }
}

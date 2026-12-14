import 'package:flutter/material.dart';

/// Semantic colors Material's ColorScheme does not cover.
/// Read with `context.appColors`.
@immutable
class AppColors extends ThemeExtension<AppColors> {
  const new({required this.success, required this.warning});

  static const light = AppColors(
    success: Color(0xFF2E7D32),
    warning: Color(0xFFED6C02),
  );

  static const dark = AppColors(
    success: Color(0xFF81C784),
    warning: Color(0xFFFFB74D),
  );

  final Color success;
  final Color warning;

  @override
  AppColors copyWith({Color? success, Color? warning}) => AppColors(
    success: success ?? this.success,
    warning: warning ?? this.warning,
  );

  @override
  AppColors lerp(AppColors? other, double t) {
    if (other == null) return this;
    return AppColors(
      success: Color.lerp(success, other.success, t)!,
      warning: Color.lerp(warning, other.warning, t)!,
    );
  }
}

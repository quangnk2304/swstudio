import 'package:flutter/material.dart';

@immutable
class Appearance {
  const new({this.themeMode = ThemeMode.system, this.locale});

  final ThemeMode themeMode;

  /// Null follows the device language.
  final Locale? locale;

  Appearance copyWith({ThemeMode? themeMode, Locale? Function()? locale}) =>
      Appearance(
        themeMode: themeMode ?? this.themeMode,
        locale: locale == null ? this.locale : locale(),
      );

  @override
  bool operator ==(Object other) =>
      other is Appearance &&
      other.themeMode == themeMode &&
      other.locale == locale;

  @override
  int get hashCode => Object.hash(themeMode, locale);
}

/// Owned by the app shell, which rebuilds MaterialApp on change.
/// The settings feature loads, edits and persists it.
class AppearanceController extends ValueNotifier<Appearance> {
  new() : super(const Appearance());
}

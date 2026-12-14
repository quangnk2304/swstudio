import 'package:flutter/widgets.dart';

/// A destination a feature offers to menus (home grid, drawer, tabs).
class NavEntry {
  const new({required this.path, required this.icon, required this.label});

  final String path;
  final IconData icon;

  /// Localized at build time.
  final String Function(BuildContext context) label;
}

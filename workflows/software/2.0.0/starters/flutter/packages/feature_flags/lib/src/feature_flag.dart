/// A typed flag. Declare it next to the feature that owns it:
///
/// ```dart
/// const authEnabled = FeatureFlag('auth.enabled', true);
/// ```
///
/// [T] is `bool`, `int`, `double`, `String` or `Map<String, Object?>`.
class FeatureFlag<T extends Object> {
  const new(
    this.key,
    this.defaultValue, {
    this.description = '',
    this.remote = true,
  });

  /// Same key in `config/<flavor>.json`, the remote JSON and Firebase.
  final String key;

  /// Used when no layer provides a valid value.
  final T defaultValue;

  /// Shown in the debug flag menu.
  final String description;

  /// False ignores remote values: only local defaults and dev overrides
  /// apply. Use for security-sensitive flags (auth gates, mock APIs) so a
  /// remote config file can never turn them on in production.
  final bool remote;

  @override
  String toString() => 'FeatureFlag($key)';
}

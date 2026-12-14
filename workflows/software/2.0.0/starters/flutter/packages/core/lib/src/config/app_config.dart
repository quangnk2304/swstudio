import 'dart:convert';

enum Flavor { dev, stg, prod }

enum RemoteFlagProvider { none, json, firebase }

/// Per-environment config, injected at build time with
/// `--dart-define-from-file=config/<flavor>.json`.
///
/// Native values (bundle id, app name, icons) live in
/// `config/flavors.yaml` and are synced to gradle / xcconfig.
class AppConfig {
  const new({
    required this.flavor,
    required this.appName,
    required this.apiBaseUrl,
    this.remoteFlagProvider = RemoteFlagProvider.none,
    this.remoteFlagUrl = '',
    this.remoteFlagTtl = const Duration(minutes: 5),
    this.localFlags = const {},
  });

  /// Reads the compile-time defines. Throws if a required one is missing so
  /// a misconfigured build fails at startup, not deep in a network call.
  factory fromEnvironment() {
    const flavor = String.fromEnvironment('FLAVOR');
    const appName = String.fromEnvironment('APP_NAME');
    const apiBaseUrl = String.fromEnvironment('API_BASE_URL');
    const provider = String.fromEnvironment(
      'REMOTE_FLAG_PROVIDER',
      defaultValue: 'none',
    );
    const flagUrl = String.fromEnvironment('REMOTE_FLAG_URL');
    const flags = String.fromEnvironment('FLAGS', defaultValue: '{}');
    const ttlSeconds = int.fromEnvironment(
      'REMOTE_FLAG_TTL_SECONDS',
      defaultValue: 300,
    );
    return AppConfig.parse({
      'FLAVOR': flavor,
      'APP_NAME': appName,
      'API_BASE_URL': apiBaseUrl,
      'REMOTE_FLAG_PROVIDER': provider,
      'REMOTE_FLAG_URL': flagUrl,
      'REMOTE_FLAG_TTL_SECONDS': '$ttlSeconds',
      'FLAGS': flags,
    });
  }

  /// Validates raw define values. Separate from [AppConfig.fromEnvironment]
  /// so it can be unit tested.
  factory parse(Map<String, String> env) {
    String required(String key) {
      final value = env[key] ?? '';
      if (value.isEmpty) {
        throw StateError(
          'Missing define "$key". Run with '
          '--dart-define-from-file=config/<flavor>.json',
        );
      }
      return value;
    }

    T byName<T extends Enum>(List<T> values, String key) {
      final raw = required(key);
      return values.firstWhere(
        (v) => v.name == raw,
        orElse: () => throw StateError(
          'Invalid $key "$raw". Expected one of ${values.map((v) => v.name)}',
        ),
      );
    }

    final provider = byName(RemoteFlagProvider.values, 'REMOTE_FLAG_PROVIDER');
    final flagUrl = env['REMOTE_FLAG_URL'] ?? '';
    if (provider == RemoteFlagProvider.json && flagUrl.isEmpty) {
      throw StateError('REMOTE_FLAG_URL is required when provider is json');
    }
    final Object? flags;
    try {
      flags = jsonDecode(env['FLAGS'] ?? '{}');
    } on FormatException catch (e) {
      throw StateError('FLAGS is not valid JSON: ${e.message}');
    }
    if (flags is! Map<String, Object?>) {
      throw StateError('FLAGS must be a JSON object');
    }
    return AppConfig(
      flavor: byName(Flavor.values, 'FLAVOR'),
      appName: required('APP_NAME'),
      apiBaseUrl: required('API_BASE_URL'),
      remoteFlagProvider: provider,
      remoteFlagUrl: flagUrl,
      remoteFlagTtl: Duration(
        seconds: int.tryParse(env['REMOTE_FLAG_TTL_SECONDS'] ?? '') ?? 300,
      ),
      localFlags: flags,
    );
  }

  final Flavor flavor;
  final String appName;
  final String apiBaseUrl;
  final RemoteFlagProvider remoteFlagProvider;
  final String remoteFlagUrl;
  final Duration remoteFlagTtl;

  /// Local flag defaults from `flavors.yaml` (`flags:`).
  final Map<String, Object?> localFlags;

  bool get isProd => flavor == Flavor.prod;
}

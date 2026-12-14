import 'dart:async';
import 'dart:convert';

import 'package:core/core.dart';
import 'package:feature_flags/src/feature_flag.dart';
import 'package:feature_flags/src/remote/noop_remote_flag_source.dart';
import 'package:feature_flags/src/remote/remote_flag_source.dart';

final _log = Logger('feature_flags');

/// Single entry point for reading flags. Features never talk to a
/// [RemoteFlagSource] directly.
class FlagService {
  new({
    required this._store,
    RemoteFlagSource remote = const NoopRemoteFlagSource(),
    Map<String, Object?> localDefaults = const {},
    this.allowOverrides = false,
    this.fetchTimeout = const Duration(seconds: 5),
  }) : _remoteSource = remote,
       _local = Map.unmodifiable(localDefaults);

  static const remoteCacheKey = 'feature_flags.remote';
  static const overridesKey = 'feature_flags.overrides';

  /// False in prod so testers' overrides never ship.
  final bool allowOverrides;
  final Duration fetchTimeout;

  final KeyValueStore _store;
  final RemoteFlagSource _remoteSource;
  final Map<String, Object?> _local;
  Map<String, Object?> _remote = const {};
  Map<String, Object?> _overrides = const {};
  final _changes = StreamController<void>.broadcast();
  StreamSubscription<Map<String, Object?>>? _updatesSub;

  Map<String, Object?> get overrides => _overrides;

  /// Fires after any layer changes. Use [watch] for a single flag.
  Stream<void> get changes => _changes.stream;

  DateTime? _lastFetch;

  /// Loads cached remote values and overrides, then fetches fresh values.
  /// With a cache the fetch runs in the background so startup is not
  /// blocked; the first launch waits up to [fetchTimeout]. Never throws.
  Future<void> init() async {
    _remote = await _readMap(remoteCacheKey);
    if (allowOverrides) _overrides = await _readMap(overridesKey);
    _updatesSub = _remoteSource.updates.listen(
      _applyRemote,
      onError: (Object e) => _log.warning('Remote flag update failed', e),
    );
    final fetch = refresh();
    if (_remote.isEmpty) {
      await fetch;
    } else {
      unawaited(fetch);
    }
  }

  Future<void> refresh() async {
    try {
      _applyRemote(await _remoteSource.fetch().timeout(fetchTimeout));
      _lastFetch = DateTime.now();
    } on Object catch (e) {
      _log.warning('Remote flag fetch failed, using cache', e);
    }
  }

  /// Fetches again when the last success is older than [ttl] (e.g. on app
  /// resume).
  Future<void> refreshIfStale(Duration ttl) async {
    final last = _lastFetch;
    if (last == null || DateTime.now().difference(last) >= ttl) {
      await refresh();
    }
  }

  T value<T extends Object>(FeatureFlag<T> flag) {
    final layers = [
      if (allowOverrides) _overrides,
      if (flag.remote) _remote,
      _local,
    ];
    for (final layer in layers) {
      final v = _coerce(flag, layer[flag.key]);
      if (v != null) return v;
    }
    return flag.defaultValue;
  }

  bool isEnabled(FeatureFlag<bool> flag) => value(flag);

  /// Emits the current value, then every change.
  Stream<T> watch<T extends Object>(FeatureFlag<T> flag) async* {
    yield value(flag);
    yield* _changes.stream.map((_) => value(flag)).distinct();
  }

  Future<void> setOverride<T extends Object>(FeatureFlag<T> flag, T v) =>
      _writeOverrides({..._overrides, flag.key: v});

  Future<void> clearOverride(FeatureFlag<Object> flag) =>
      _writeOverrides({..._overrides}..remove(flag.key));

  Future<void> clearAllOverrides() => _writeOverrides(const {});

  Future<void> dispose() async {
    await _updatesSub?.cancel();
    await _changes.close();
  }

  void _applyRemote(Map<String, Object?> values) {
    _remote = Map.unmodifiable(values);
    unawaited(
      _store
          .setString(remoteCacheKey, jsonEncode(values))
          .catchError(
            (Object e) => _log.warning('Caching remote flags failed', e),
          ),
    );
    _changes.add(null);
  }

  Future<void> _writeOverrides(Map<String, Object?> values) async {
    if (!allowOverrides) {
      throw StateError('Flag overrides are disabled in this build');
    }
    _overrides = Map.unmodifiable(values);
    await _store.setString(overridesKey, jsonEncode(values));
    _changes.add(null);
  }

  Future<Map<String, Object?>> _readMap(String key) async {
    try {
      final raw = await _store.getString(key);
      if (raw == null) return const {};
      final decoded = jsonDecode(raw);
      return decoded is Map<String, Object?> ? decoded : const {};
    } on Object catch (e) {
      _log.warning('Corrupt flag cache "$key", ignoring', e);
      return const {};
    }
  }

  /// Returns [raw] as [T], parsing strings from providers like Firebase.
  /// Null means "invalid here, try the next layer".
  T? _coerce<T extends Object>(FeatureFlag<T> flag, Object? raw) {
    if (raw == null) return null;
    final d = flag.defaultValue;
    if (d is double && raw is num) return raw.toDouble() as T;
    if (raw is T) return raw;
    if (raw is! String) return _invalid(flag, raw);
    final parsed = switch (d) {
      bool() => switch (raw.toLowerCase()) {
        'true' => true,
        'false' => false,
        _ => null,
      },
      int() => int.tryParse(raw),
      double() => double.tryParse(raw),
      Map() => _tryJson(raw),
      _ => null,
    };
    return parsed is T ? parsed : _invalid(flag, raw);
  }

  T? _invalid<T extends Object>(FeatureFlag<T> flag, Object raw) {
    _log.warning('Flag ${flag.key}: "$raw" is not a $T, skipping');
    return null;
  }

  Object? _tryJson(String raw) {
    try {
      return jsonDecode(raw);
    } on FormatException {
      return null;
    }
  }
}

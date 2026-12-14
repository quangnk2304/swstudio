import 'package:feature_flags/feature_flags.dart';
import 'package:firebase_remote_config/firebase_remote_config.dart';

/// Values are returned as strings; FlagService coerces them to the flag type.
/// Requires `Firebase.initializeApp` before construction.
class FirebaseRemoteFlagSource implements RemoteFlagSource {
  new({
    FirebaseRemoteConfig? remoteConfig,
    this.minimumFetchInterval = const Duration(minutes: 5),
    this.fetchTimeout = const Duration(seconds: 10),
  }) : _rc = remoteConfig ?? FirebaseRemoteConfig.instance;

  final FirebaseRemoteConfig _rc;
  final Duration minimumFetchInterval;
  final Duration fetchTimeout;
  bool _configured = false;

  @override
  Future<Map<String, Object?>> fetch() async {
    if (!_configured) {
      await _rc.setConfigSettings(
        RemoteConfigSettings(
          fetchTimeout: fetchTimeout,
          minimumFetchInterval: minimumFetchInterval,
        ),
      );
      _configured = true;
    }
    await _rc.fetchAndActivate();
    return _snapshot();
  }

  @override
  Stream<Map<String, Object?>> get updates =>
      _rc.onConfigUpdated.asyncMap((_) async {
        await _rc.activate();
        return _snapshot();
      });

  /// Only values set in the console; in-app defaults belong to FlagService.
  Map<String, Object?> _snapshot() => {
    for (final MapEntry(:key, :value) in _rc.getAll().entries)
      if (value.source == ValueSource.valueRemote) key: value.asString(),
  };
}

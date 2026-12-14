/// Where remote flag values come from. Pick one per flavor in
/// `config/flavors.yaml` (`remoteFlags.provider`).
///
/// Values may be typed (JSON) or strings (Firebase); FlagService coerces.
/// To add a provider (LaunchDarkly, Supabase, ...) implement this and
/// register it in the app shell.
abstract interface class RemoteFlagSource {
  /// Latest values. Throw on failure; FlagService falls back to cache.
  Future<Map<String, Object?>> fetch();

  /// Pushed updates for providers with realtime support, else empty.
  Stream<Map<String, Object?>> get updates;
}

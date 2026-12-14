import 'dart:async';

/// Cross-feature session signals. The HTTP layer reports 401s, the auth
/// feature listens and signs out, without either knowing the other.
class SessionEvents {
  final _unauthorized = StreamController<void>.broadcast();

  Stream<void> get unauthorized => _unauthorized.stream;

  void reportUnauthorized() => _unauthorized.add(null);

  Future<void> dispose() => _unauthorized.close();
}

/// Renews the access token. Implemented by the auth feature and called by
/// the HTTP layer on 401, so neither depends on the other.
abstract interface class SessionRefresher {
  /// New access token (already saved), or null if the session is over.
  Future<String?> refresh();
}

/// Async string key-value storage. Implemented in `core_storage`.
///
/// Lives in `core` so pure Dart packages can depend on the contract.
abstract interface class KeyValueStore {
  Future<String?> getString(String key);
  Future<void> setString(String key, String value);
  Future<void> remove(String key);
}

/// Encrypted storage for tokens and secrets. Implemented in `core_storage`.
abstract interface class SecureStore {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
}

/// Storage keys shared across packages. Feature-private keys stay in the
/// feature and are prefixed with its name.
abstract final class StorageKeys {
  static const accessToken = 'auth.access_token';
  static const refreshToken = 'auth.refresh_token';
}

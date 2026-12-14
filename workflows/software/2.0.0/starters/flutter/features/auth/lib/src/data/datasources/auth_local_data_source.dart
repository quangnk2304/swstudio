import 'dart:convert';

import 'package:auth/src/data/models/user_dto.dart';
import 'package:core/core.dart';

/// Tokens go to [SecureStore]; the cached profile to [KeyValueStore].
class AuthLocalDataSource {
  const new(this._secure, this._store);

  static const userKey = 'auth.user';

  final SecureStore _secure;
  final KeyValueStore _store;

  Future<String?> accessToken() => _secure.read(StorageKeys.accessToken);

  Future<String?> refreshToken() => _secure.read(StorageKeys.refreshToken);

  Future<void> saveTokens({
    required String accessToken,
    String? refreshToken,
  }) async {
    await _secure.write(StorageKeys.accessToken, accessToken);
    if (refreshToken != null) {
      await _secure.write(StorageKeys.refreshToken, refreshToken);
    }
  }

  Future<void> saveSession({
    required String accessToken,
    required UserDto user,
    String? refreshToken,
  }) async {
    await saveTokens(accessToken: accessToken, refreshToken: refreshToken);
    await saveUser(user);
  }

  Future<void> saveUser(UserDto user) =>
      _store.setString(userKey, jsonEncode(user.toJson()));

  Future<UserDto?> cachedUser() async {
    final raw = await _store.getString(userKey);
    if (raw == null) return null;
    try {
      return UserDto.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } on Object {
      return null;
    }
  }

  Future<void> clear() async {
    await _secure.delete(StorageKeys.accessToken);
    await _secure.delete(StorageKeys.refreshToken);
    await _store.remove(userKey);
  }
}

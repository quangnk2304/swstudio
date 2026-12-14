import 'dart:convert';

import 'package:auth/src/data/datasources/auth_remote_data_source.dart';
import 'package:auth/src/data/models/login_response_dto.dart';
import 'package:auth/src/data/models/token_response_dto.dart';
import 'package:auth/src/data/models/user_dto.dart';
import 'package:core/core.dart';
import 'package:core_network/core_network.dart';

/// Local backend for flag `auth.mock_api`, so the app runs before the real
/// API exists. Any email works with password `password`. The signed-in
/// user survives restarts like a real server session.
class FakeAuthRemoteDataSource implements AuthRemoteDataSource {
  const new(this._store);

  static const password = 'password';
  static const userKey = 'auth.fake_server_user';

  final KeyValueStore _store;

  @override
  Future<LoginResponseDto> login(String email, String password) async {
    await Future<void>.delayed(const Duration(milliseconds: 300));
    if (password != FakeAuthRemoteDataSource.password) {
      throw _error('/auth/login', 401);
    }
    final user = UserDto(id: '1', email: email, name: email.split('@').first);
    await _store.setString(userKey, jsonEncode(user.toJson()));
    return LoginResponseDto(
      accessToken: 'fake-access',
      refreshToken: 'fake-refresh',
      user: user,
    );
  }

  @override
  Future<TokenResponseDto> refresh(String refreshToken) async {
    if (refreshToken != 'fake-refresh') throw _error('/auth/refresh', 401);
    return const TokenResponseDto(
      accessToken: 'fake-access',
      refreshToken: 'fake-refresh',
    );
  }

  @override
  Future<UserDto> me() async {
    final raw = await _store.getString(userKey);
    if (raw == null) throw _error('/auth/me', 401);
    return UserDto.fromJson(jsonDecode(raw) as Map<String, dynamic>);
  }

  @override
  Future<void> logout() => _store.remove(userKey);

  DioException _error(String path, int status) {
    final req = RequestOptions(path: path);
    return DioException(
      requestOptions: req,
      type: DioExceptionType.badResponse,
      response: Response(requestOptions: req, statusCode: status),
    );
  }
}

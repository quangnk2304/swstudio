import 'package:auth/src/data/datasources/auth_local_data_source.dart';
import 'package:auth/src/data/datasources/auth_remote_data_source.dart';
import 'package:core/core.dart';

/// Called by the HTTP layer on 401. Swaps the refresh token for a new
/// access token; returns null when the session cannot be renewed.
class AuthTokenRefresher implements SessionRefresher {
  const new(this._remote, this._local);

  final AuthRemoteDataSource _remote;
  final AuthLocalDataSource _local;

  @override
  Future<String?> refresh() async {
    try {
      final refreshToken = await _local.refreshToken();
      if (refreshToken == null || refreshToken.isEmpty) return null;
      final tokens = await _remote.refresh(refreshToken);
      await _local.saveTokens(
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      );
      return tokens.accessToken;
    } on Object {
      return null;
    }
  }
}

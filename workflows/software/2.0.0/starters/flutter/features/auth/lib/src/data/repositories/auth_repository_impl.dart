import 'package:auth/src/data/datasources/auth_local_data_source.dart';
import 'package:auth/src/data/datasources/auth_remote_data_source.dart';
import 'package:auth/src/data/models/user_dto.dart';
import 'package:auth/src/domain/entities/user.dart';
import 'package:auth/src/domain/repositories/auth_repository.dart';
import 'package:core/core.dart';
import 'package:core_network/core_network.dart';

class AuthRepositoryImpl implements AuthRepository {
  const new(this._remote, this._local);

  final AuthRemoteDataSource _remote;
  final AuthLocalDataSource _local;

  @override
  Future<Result<User>> login({
    required String email,
    required String password,
  }) => guard(() async {
    final res = await _remote.login(email, password);
    await _local.saveSession(
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      user: res.user,
    );
    return res.user.toEntity();
  });

  @override
  Future<Result<void>> logout({bool notifyServer = true}) async {
    // Server logout is best effort; the local session must always go.
    if (notifyServer) await guard(_remote.logout);
    try {
      await _local.clear();
    } on Exception catch (e) {
      return Err(CacheFailure('Could not clear session', cause: e));
    }
    return const Ok(null);
  }

  @override
  Future<Result<User?>> restoreSession() async {
    try {
      return await _restore();
    } on Exception catch (e) {
      // Keychain or prefs failures must not block startup.
      return Err(CacheFailure('Could not read session', cause: e));
    }
  }

  Future<Result<User?>> _restore() async {
    if (await _local.accessToken() == null) return const Ok(null);
    final result = await guard(_remote.me);
    switch (result) {
      case Ok(:final value):
        await _local.saveUser(value);
        return Ok(value.toEntity());
      case Err(failure: UnauthorizedFailure()):
        await _local.clear();
        return const Ok(null);
      case Err(failure: NetworkFailure() && final failure):
        final cached = await _local.cachedUser();
        return cached == null ? Err(failure) : Ok(cached.toEntity());
      case Err(:final failure):
        return Err(failure);
    }
  }
}

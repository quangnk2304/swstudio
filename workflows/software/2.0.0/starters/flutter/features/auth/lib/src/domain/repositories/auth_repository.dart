import 'package:auth/src/domain/entities/user.dart';
import 'package:core/core.dart';

abstract interface class AuthRepository {
  Future<Result<User>> login({required String email, required String password});

  /// Always clears the local session, even if the server call fails.
  /// [notifyServer] false skips the server call (session already expired).
  Future<Result<void>> logout({bool notifyServer = true});

  /// Ok(null) when signed out. Falls back to the cached user offline.
  Future<Result<User?>> restoreSession();
}

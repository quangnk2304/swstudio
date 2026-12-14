import 'package:auth/src/domain/entities/user.dart';
import 'package:auth/src/domain/repositories/auth_repository.dart';
import 'package:core/core.dart';

class RestoreSession {
  const new(this._repository);

  final AuthRepository _repository;

  Future<Result<User?>> call() => _repository.restoreSession();
}

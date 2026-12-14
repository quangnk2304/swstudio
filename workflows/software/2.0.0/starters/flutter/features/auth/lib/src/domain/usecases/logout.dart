import 'package:auth/src/domain/repositories/auth_repository.dart';
import 'package:core/core.dart';

class Logout {
  const new(this._repository);

  final AuthRepository _repository;

  Future<Result<void>> call({bool notifyServer = true}) =>
      _repository.logout(notifyServer: notifyServer);
}

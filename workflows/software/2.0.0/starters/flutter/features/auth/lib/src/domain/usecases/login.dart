import 'package:auth/src/domain/entities/user.dart';
import 'package:auth/src/domain/repositories/auth_repository.dart';
import 'package:core/core.dart';

class Login {
  const new(this._repository);

  /// [ValidationFailure.code] when email or password is empty.
  static const credentialsRequired = 'credentials_required';

  final AuthRepository _repository;

  Future<Result<User>> call({required String email, required String password}) {
    final trimmed = email.trim();
    if (trimmed.isEmpty || password.isEmpty) {
      return Future.value(const Err(ValidationFailure(credentialsRequired)));
    }
    return _repository.login(email: trimmed, password: password);
  }
}

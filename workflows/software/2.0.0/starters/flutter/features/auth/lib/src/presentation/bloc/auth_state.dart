import 'package:auth/src/domain/entities/user.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

part 'auth_state.freezed.dart';

@freezed
sealed class AuthState with _$AuthState {
  const factory unknown() = AuthUnknown;
  const factory authenticated(User user) = Authenticated;
  const factory unauthenticated() = Unauthenticated;
}

import 'package:auth/src/domain/entities/user.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

part 'auth_event.freezed.dart';

@freezed
sealed class AuthEvent with _$AuthEvent {
  /// Startup: read the saved session.
  const factory restoreRequested() = AuthRestoreRequested;

  /// Sent by LoginBloc after a successful sign in.
  const factory loggedIn(User user) = AuthLoggedIn;

  /// User tapped sign out.
  const factory logoutRequested() = AuthLogoutRequested;

  /// The API answered 401 and the token could not be refreshed.
  /// Clears the local session without calling the server.
  const factory sessionExpired() = AuthSessionExpired;
}

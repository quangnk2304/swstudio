import 'dart:async';

import 'package:auth/src/domain/entities/user.dart';
import 'package:auth/src/domain/usecases/logout.dart';
import 'package:auth/src/domain/usecases/restore_session.dart';
import 'package:auth/src/presentation/bloc/auth_event.dart';
import 'package:auth/src/presentation/bloc/auth_state.dart';
import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';

/// App-wide session. Drives the auth guard.
class AuthBloc extends Bloc<AuthEvent, AuthState> {
  new({
    required this._restoreSession,
    required this._logout,
    required SessionEvents sessionEvents,
  }) : super(const AuthState.unknown()) {
    on<AuthRestoreRequested>(_onRestoreRequested);
    on<AuthLoggedIn>((e, emit) => emit(AuthState.authenticated(e.user)));
    on<AuthLogoutRequested>(_onLogoutRequested, transformer: droppable());
    on<AuthSessionExpired>(_onSessionExpired, transformer: droppable());
    // Only a signed-in session can expire. 401s while restoring or after
    // sign out are ignored, so a 401 can never start a sign-out loop.
    _sub = sessionEvents.unauthorized.listen((_) {
      if (isAuthenticated) add(const AuthEvent.sessionExpired());
    });
  }

  final RestoreSession _restoreSession;
  final Logout _logout;
  late final StreamSubscription<void> _sub;

  bool get isAuthenticated => state is Authenticated;

  Future<void> _onRestoreRequested(
    AuthRestoreRequested event,
    Emitter<AuthState> emit,
  ) async {
    final result = await _restoreSession();
    emit(switch (result) {
      Ok(value: final User user) => AuthState.authenticated(user),
      _ => const AuthState.unauthenticated(),
    });
  }

  Future<void> _onLogoutRequested(
    AuthLogoutRequested event,
    Emitter<AuthState> emit,
  ) async {
    await _logout();
    emit(const AuthState.unauthenticated());
  }

  Future<void> _onSessionExpired(
    AuthSessionExpired event,
    Emitter<AuthState> emit,
  ) async {
    // Several 401s may queue up before the first one signs out.
    if (!isAuthenticated) return;
    await _logout(notifyServer: false);
    emit(const AuthState.unauthenticated());
  }

  @override
  Future<void> close() async {
    await _sub.cancel();
    await super.close();
  }
}

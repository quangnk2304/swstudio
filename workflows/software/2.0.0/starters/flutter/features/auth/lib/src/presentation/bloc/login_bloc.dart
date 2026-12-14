import 'package:auth/src/domain/usecases/login.dart';
import 'package:auth/src/presentation/bloc/auth_bloc.dart';
import 'package:auth/src/presentation/bloc/auth_event.dart';
import 'package:auth/src/presentation/bloc/login_event.dart';
import 'package:auth/src/presentation/bloc/login_state.dart';
import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';

class LoginBloc extends Bloc<LoginEvent, LoginState> {
  new(this._login, this._auth) : super(const LoginState()) {
    // Extra taps while a request is in flight are dropped.
    on<LoginSubmitted>(_onSubmitted, transformer: droppable());
  }

  final Login _login;
  final AuthBloc _auth;

  Future<void> _onSubmitted(
    LoginSubmitted event,
    Emitter<LoginState> emit,
  ) async {
    emit(const LoginState(status: LoadStatus.loading));
    final result = await _login(email: event.email, password: event.password);
    switch (result) {
      case Ok(:final value):
        emit(const LoginState(status: LoadStatus.ready));
        _auth.add(AuthEvent.loggedIn(value));
      case Err(:final failure):
        emit(LoginState(status: LoadStatus.failure, failure: failure));
    }
  }
}

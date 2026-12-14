import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

part 'login_state.freezed.dart';

@freezed
abstract class LoginState with _$LoginState {
  const factory({
    @Default(LoadStatus.initial) LoadStatus status,
    Failure? failure,
  }) = _LoginState;
}

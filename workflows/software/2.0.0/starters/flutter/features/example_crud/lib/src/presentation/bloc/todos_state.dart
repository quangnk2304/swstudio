import 'package:core/core.dart';
import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

part 'todos_state.freezed.dart';

@freezed
abstract class TodosState with _$TodosState {
  const factory({
    @Default(LoadStatus.initial) LoadStatus status,
    @Default(<Todo>[]) List<Todo> todos,

    /// Load failure (full screen) or last action failure (snackbar).
    Failure? failure,
  }) = _TodosState;
}

import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

part 'todos_event.freezed.dart';

@freezed
sealed class TodosEvent with _$TodosEvent {
  const factory requested() = TodosRequested;
  const factory added(String title) = TodoAdded;
  const factory toggled(Todo todo) = TodoToggled;
  const factory deleted(String id) = TodoDeleted;
}

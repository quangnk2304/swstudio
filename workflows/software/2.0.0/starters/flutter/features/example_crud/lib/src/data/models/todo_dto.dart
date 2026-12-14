import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

part 'todo_dto.freezed.dart';
part 'todo_dto.g.dart';

@freezed
abstract class TodoDto with _$TodoDto {
  const factory({
    required String id,
    required String title,
    @Default(false) bool done,
  }) = _TodoDto;

  factory fromJson(Map<String, dynamic> json) => _$TodoDtoFromJson(json);

  factory fromEntity(Todo t) => TodoDto(id: t.id, title: t.title, done: t.done);
}

extension TodoDtoX on TodoDto {
  Todo toEntity() => Todo(id: id, title: title, done: done);
}

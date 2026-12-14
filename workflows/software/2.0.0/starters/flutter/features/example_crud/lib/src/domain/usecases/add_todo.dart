import 'package:core/core.dart';
import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:example_crud/src/domain/repositories/todo_repository.dart';

class AddTodo {
  const new(this._repository);

  static const maxLength = 200;

  /// [ValidationFailure.code] for an empty or too long title.
  static const titleLength = 'title_length';

  final TodoRepository _repository;

  Future<Result<Todo>> call(String title) {
    final trimmed = title.trim();
    if (trimmed.isEmpty || trimmed.length > maxLength) {
      return Future.value(const Err(ValidationFailure(titleLength)));
    }
    return _repository.add(trimmed);
  }
}

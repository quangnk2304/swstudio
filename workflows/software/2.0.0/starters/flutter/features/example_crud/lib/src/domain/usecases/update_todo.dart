import 'package:core/core.dart';
import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:example_crud/src/domain/repositories/todo_repository.dart';

class UpdateTodo {
  const new(this._repository);

  final TodoRepository _repository;

  Future<Result<Todo>> call(Todo todo) => _repository.update(todo);
}

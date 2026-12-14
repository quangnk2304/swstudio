import 'package:core/core.dart';
import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:example_crud/src/domain/repositories/todo_repository.dart';

class GetTodos {
  const new(this._repository);

  final TodoRepository _repository;

  Future<Result<List<Todo>>> call() => _repository.getAll();
}

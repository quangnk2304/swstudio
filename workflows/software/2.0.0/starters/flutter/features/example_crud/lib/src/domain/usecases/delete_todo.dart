import 'package:core/core.dart';
import 'package:example_crud/src/domain/repositories/todo_repository.dart';

class DeleteTodo {
  const new(this._repository);

  final TodoRepository _repository;

  Future<Result<void>> call(String id) => _repository.delete(id);
}

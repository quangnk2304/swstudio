import 'package:core/core.dart';
import 'package:example_crud/src/domain/entities/todo.dart';

abstract interface class TodoRepository {
  Future<Result<List<Todo>>> getAll();
  Future<Result<Todo>> add(String title);
  Future<Result<Todo>> update(Todo todo);
  Future<Result<void>> delete(String id);
}

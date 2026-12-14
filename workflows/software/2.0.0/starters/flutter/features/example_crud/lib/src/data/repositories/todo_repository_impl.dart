import 'package:core/core.dart';
import 'package:core_network/core_network.dart';
import 'package:example_crud/src/data/datasources/todo_remote_data_source.dart';
import 'package:example_crud/src/data/models/todo_dto.dart';
import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:example_crud/src/domain/repositories/todo_repository.dart';

class TodoRepositoryImpl implements TodoRepository {
  const new(this._remote);

  final TodoRemoteDataSource _remote;

  @override
  Future<Result<List<Todo>>> getAll() => guard(
    () async => [for (final dto in await _remote.getAll()) dto.toEntity()],
  );

  @override
  Future<Result<Todo>> add(String title) =>
      guard(() async => (await _remote.create(title)).toEntity());

  @override
  Future<Result<Todo>> update(Todo todo) => guard(
    () async => (await _remote.update(TodoDto.fromEntity(todo))).toEntity(),
  );

  @override
  Future<Result<void>> delete(String id) => guard(() => _remote.delete(id));
}

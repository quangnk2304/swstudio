import 'package:example_crud/src/data/datasources/todo_remote_data_source.dart';
import 'package:example_crud/src/data/models/todo_dto.dart';

/// In-memory backend for flag `example_crud.mock_api`.
class FakeTodoRemoteDataSource implements TodoRemoteDataSource {
  final _todos = <String, TodoDto>{
    '1': const TodoDto(id: '1', title: 'Read CLAUDE.md'),
    '2': const TodoDto(id: '2', title: 'Run melos run verify', done: true),
  };
  var _nextId = 3;

  @override
  Future<List<TodoDto>> getAll() async => _todos.values.toList();

  @override
  Future<TodoDto> create(String title) async {
    final todo = TodoDto(id: '${_nextId++}', title: title);
    return _todos[todo.id] = todo;
  }

  @override
  Future<TodoDto> update(TodoDto todo) async => _todos[todo.id] = todo;

  @override
  Future<void> delete(String id) async => _todos.remove(id);
}

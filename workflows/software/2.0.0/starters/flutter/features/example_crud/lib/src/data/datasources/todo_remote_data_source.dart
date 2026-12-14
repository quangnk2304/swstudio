import 'package:core_network/core_network.dart';
import 'package:example_crud/src/data/models/todo_dto.dart';

abstract interface class TodoRemoteDataSource {
  Future<List<TodoDto>> getAll();
  Future<TodoDto> create(String title);
  Future<TodoDto> update(TodoDto todo);
  Future<void> delete(String id);
}

/// REST: `GET/POST /todos`, `PUT/DELETE /todos/{id}`.
class TodoApi implements TodoRemoteDataSource {
  const new(this._dio);

  final Dio _dio;

  @override
  Future<List<TodoDto>> getAll() async {
    final res = await _dio.get<List<dynamic>>('/todos');
    return [
      for (final json in res.data!)
        TodoDto.fromJson(json as Map<String, dynamic>),
    ];
  }

  @override
  Future<TodoDto> create(String title) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/todos',
      data: {'title': title},
    );
    return TodoDto.fromJson(res.data!);
  }

  @override
  Future<TodoDto> update(TodoDto todo) async {
    final res = await _dio.put<Map<String, dynamic>>(
      '/todos/${todo.id}',
      data: todo.toJson(),
    );
    return TodoDto.fromJson(res.data!);
  }

  @override
  Future<void> delete(String id) => _dio.delete<void>('/todos/$id');
}

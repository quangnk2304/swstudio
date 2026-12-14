import 'package:core_network/core_network.dart';
import 'package:example_crud/src/data/datasources/todo_remote_data_source.dart';
import 'package:example_crud/src/data/models/todo_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  const todo = {'id': '1', 'title': 'A', 'done': false};
  late FakeHttpAdapter http;
  late TodoApi api;

  setUp(() {
    http = FakeHttpAdapter({
      'GET /todos': (200, [todo]),
      'POST /todos': (201, todo),
      'PUT /todos/1': (200, {...todo, 'done': true}),
      'DELETE /todos/1': (204, null),
    });
    api = TodoApi(Dio()..httpClientAdapter = http);
  });

  test('CRUD hits the REST endpoints', () async {
    expect(await api.getAll(), [const TodoDto(id: '1', title: 'A')]);
    expect((await api.create('A')).id, '1');
    expect(http.requests.last.data, {'title': 'A'});
    final updated = await api.update(const TodoDto(id: '1', title: 'A'));
    expect(updated.done, isTrue);
    await api.delete('1');
    expect(http.requests.map((r) => '${r.method} ${r.path}'), [
      'GET /todos',
      'POST /todos',
      'PUT /todos/1',
      'DELETE /todos/1',
    ]);
  });

  test('missing field fails parsing so guard() maps it', () async {
    http.routes['GET /todos'] = (
      200,
      [
        {'id': '1'},
      ],
    );
    await expectLater(api.getAll(), throwsA(isA<TypeError>()));
  });
}

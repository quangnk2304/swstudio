import 'package:core/core.dart';
import 'package:example_crud/src/domain/usecases/get_todos.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  test('delegates to repository', () async {
    final repo = MockTodoRepository();
    when(repo.getAll).thenAnswer((_) async => const Ok([todoA]));
    expect(await GetTodos(repo)(), const Ok([todoA]));
  });
}

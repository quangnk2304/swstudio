import 'package:core/core.dart';
import 'package:example_crud/src/domain/usecases/update_todo.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  test('delegates to repository', () async {
    final repo = MockTodoRepository();
    when(() => repo.update(todoA)).thenAnswer((_) async => const Ok(todoA));
    expect(await UpdateTodo(repo)(todoA), const Ok(todoA));
  });
}

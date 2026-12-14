import 'package:core/core.dart';
import 'package:example_crud/src/domain/usecases/delete_todo.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  test('delegates to repository', () async {
    final repo = MockTodoRepository();
    when(() => repo.delete('1')).thenAnswer((_) async => const Ok<void>(null));
    expect(await DeleteTodo(repo)('1'), const Ok<void>(null));
  });
}

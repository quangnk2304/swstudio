import 'package:core/core.dart';
import 'package:example_crud/src/domain/usecases/add_todo.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  late MockTodoRepository repo;

  setUp(() => repo = MockTodoRepository());

  test('trims title before saving', () async {
    when(() => repo.add('A')).thenAnswer((_) async => const Ok(todoA));
    expect(await AddTodo(repo)('  A '), const Ok(todoA));
  });

  test('rejects empty and too long titles', () async {
    for (final title in ['   ', 'x' * (AddTodo.maxLength + 1)]) {
      final r = await AddTodo(repo)(title);
      expect(r.fold((f) => f, (_) => null), isA<ValidationFailure>());
    }
    verifyZeroInteractions(repo);
  });
}

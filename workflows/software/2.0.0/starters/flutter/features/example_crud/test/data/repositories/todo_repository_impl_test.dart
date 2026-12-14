import 'package:core/core.dart';
import 'package:core_network/core_network.dart';
import 'package:example_crud/src/data/models/todo_dto.dart';
import 'package:example_crud/src/data/repositories/todo_repository_impl.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  late MockTodoRemote remote;
  late TodoRepositoryImpl repo;

  setUpAll(() => registerFallbackValue(const TodoDto(id: '', title: '')));

  setUp(() {
    remote = MockTodoRemote();
    repo = TodoRepositoryImpl(remote);
  });

  test('maps DTOs to entities', () async {
    when(remote.getAll)
        .thenAnswer((_) async => [const TodoDto(id: '1', title: 'A')]);
    expect(await repo.getAll(), const Ok([todoA]));
  });

  test('update sends DTO and returns entity', () async {
    when(() => remote.update(any()))
        .thenAnswer((i) async => i.positionalArguments.first as TodoDto);
    expect(await repo.update(todoB), const Ok(todoB));
  });

  test('network errors become NetworkFailure', () async {
    when(() => remote.delete('1')).thenThrow(
      DioException(
        requestOptions: RequestOptions(),
        type: DioExceptionType.connectionTimeout,
      ),
    );
    final r = await repo.delete('1');
    expect(r.fold((f) => f, (_) => null), isA<NetworkFailure>());
  });

  test('bad JSON shape becomes UnknownFailure', () async {
    when(remote.getAll).thenAnswer((_) async => throw TypeError());
    final r = await repo.getAll();
    expect(r.fold((f) => f, (_) => null), isA<UnknownFailure>());
  });
}

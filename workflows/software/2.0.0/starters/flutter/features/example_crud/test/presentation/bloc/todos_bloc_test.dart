import 'package:bloc_test/bloc_test.dart';
import 'package:core/core.dart';
import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:example_crud/src/domain/usecases/add_todo.dart';
import 'package:example_crud/src/domain/usecases/delete_todo.dart';
import 'package:example_crud/src/domain/usecases/get_todos.dart';
import 'package:example_crud/src/domain/usecases/update_todo.dart';
import 'package:example_crud/src/presentation/bloc/todos_bloc.dart';
import 'package:example_crud/src/presentation/bloc/todos_event.dart';
import 'package:example_crud/src/presentation/bloc/todos_state.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../mocks.dart';

void main() {
  late MockTodoRepository repo;

  setUpAll(() => registerFallbackValue(todoA));
  setUp(() => repo = MockTodoRepository());

  TodosBloc build() => TodosBloc(
    getTodos: GetTodos(repo),
    addTodo: AddTodo(repo),
    updateTodo: UpdateTodo(repo),
    deleteTodo: DeleteTodo(repo),
  );

  const ready = TodosState(status: LoadStatus.ready, todos: [todoA, todoB]);

  blocTest<TodosBloc, TodosState>(
    'loads todos',
    setUp: () =>
        when(repo.getAll).thenAnswer((_) async => const Ok([todoA, todoB])),
    build: build,
    act: (b) => b.add(const TodosRequested()),
    expect: () => const [TodosState(status: LoadStatus.loading), ready],
  );

  blocTest<TodosBloc, TodosState>(
    'load failure shows failure state',
    setUp: () =>
        when(repo.getAll).thenAnswer((_) async => const Err(NetworkFailure())),
    build: build,
    act: (b) => b.add(const TodosRequested()),
    expect: () => const [
      TodosState(status: LoadStatus.loading),
      TodosState(status: LoadStatus.failure, failure: NetworkFailure()),
    ],
  );

  blocTest<TodosBloc, TodosState>(
    'add appends the created todo',
    setUp: () =>
        when(() => repo.add('C'))
            .thenAnswer((_) async => const Ok(Todo3.value)),
    build: build,
    seed: () => ready,
    act: (b) => b.add(const TodoAdded('C')),
    expect: () => [
      ready.copyWith(todos: [todoA, todoB, Todo3.value]),
    ],
  );

  blocTest<TodosBloc, TodosState>(
    'toggle is optimistic and rolls back on failure',
    setUp: () => when(
      () => repo.update(any()),
    ).thenAnswer((_) async => const Err(ServerFailure('no', statusCode: 500))),
    build: build,
    seed: () => ready,
    act: (b) => b.add(const TodoToggled(todoA)),
    expect: () => [
      ready.copyWith(todos: [todoA.copyWith(done: true), todoB]),
      ready.copyWith(failure: const ServerFailure('no', statusCode: 500)),
    ],
  );

  blocTest<TodosBloc, TodosState>(
    'delete removes immediately',
    setUp: () =>
        when(() => repo.delete('1')).thenAnswer((_) async => const Ok(null)),
    build: build,
    seed: () => ready,
    act: (b) => b.add(const TodoDeleted('1')),
    expect: () => [
      ready.copyWith(todos: [todoB]),
    ],
  );

  blocTest<TodosBloc, TodosState>(
    'rollback of a failed toggle does not resurrect a later delete',
    setUp: () {
      when(() => repo.update(any())).thenAnswer((_) async {
        await Future<void>.delayed(const Duration(milliseconds: 20));
        return const Err(NetworkFailure());
      });
      when(() => repo.delete('2')).thenAnswer((_) async => const Ok(null));
    },
    build: build,
    seed: () => ready,
    act: (b) => b
      ..add(const TodoToggled(todoA))
      ..add(const TodoDeleted('2')),
    wait: const Duration(milliseconds: 60),
    verify: (b) => expect(b.state.todos, [todoA]),
  );
}

abstract final class Todo3 {
  static const value = Todo(id: '3', title: 'C');
}

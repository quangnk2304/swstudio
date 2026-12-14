import 'package:example_crud/src/data/datasources/fake_todo_remote_data_source.dart';
import 'package:example_crud/src/data/repositories/todo_repository_impl.dart';
import 'package:example_crud/src/domain/usecases/add_todo.dart';
import 'package:example_crud/src/domain/usecases/delete_todo.dart';
import 'package:example_crud/src/domain/usecases/get_todos.dart';
import 'package:example_crud/src/domain/usecases/update_todo.dart';
import 'package:example_crud/src/presentation/bloc/todos_bloc.dart';
import 'package:example_crud/src/presentation/pages/todos_page.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:l10n/l10n.dart';

/// Full stack against the fake data source: page, bloc, use cases, repo.
void main() {
  Future<void> pump(WidgetTester tester) async {
    final repo = TodoRepositoryImpl(FakeTodoRemoteDataSource());
    final di = GetIt.asNewInstance()
      ..registerFactory(
        () => TodosBloc(
          getTodos: GetTodos(repo),
          addTodo: AddTodo(repo),
          updateTodo: UpdateTodo(repo),
          deleteTodo: DeleteTodo(repo),
        ),
      );
    await tester.pumpWidget(
      RepositoryProvider.value(
        value: di,
        child: const MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          home: TodosPage(),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('add, toggle and delete', (tester) async {
    await pump(tester);
    expect(find.byType(CheckboxListTile), findsNWidgets(2));

    await tester.tap(find.byKey(const Key('todos_add')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('todos_save')));
    await tester.pump();
    expect(find.text('Title is required'), findsOneWidget);
    await tester.enterText(find.byKey(const Key('todos_title_field')), 'Ship');
    await tester.tap(find.byKey(const Key('todos_save')));
    await tester.pumpAndSettle();
    expect(find.text('Ship'), findsOneWidget);

    await tester.tap(find.text('Ship'));
    await tester.pumpAndSettle();
    expect(
      tester.widget<CheckboxListTile>(find.byType(CheckboxListTile).last).value,
      isTrue,
    );

    await tester.drag(find.text('Ship'), const Offset(-500, 0));
    await tester.pumpAndSettle();
    expect(find.text('Ship'), findsNothing);
  });

  testWidgets('too long title shows the localized validation message', (
    tester,
  ) async {
    await pump(tester);
    await tester.tap(find.byKey(const Key('todos_add')));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('todos_title_field')),
      'x' * (AddTodo.maxLength + 1),
    );
    await tester.tap(find.byKey(const Key('todos_save')));
    await tester.pumpAndSettle();
    expect(find.text('Title must be 1 to 200 characters'), findsOneWidget);
  });
}

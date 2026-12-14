import 'package:core_network/core_network.dart';
import 'package:example_crud/src/data/datasources/fake_todo_remote_data_source.dart';
import 'package:example_crud/src/data/datasources/todo_remote_data_source.dart';
import 'package:example_crud/src/data/repositories/todo_repository_impl.dart';
import 'package:example_crud/src/domain/repositories/todo_repository.dart';
import 'package:example_crud/src/domain/usecases/add_todo.dart';
import 'package:example_crud/src/domain/usecases/delete_todo.dart';
import 'package:example_crud/src/domain/usecases/get_todos.dart';
import 'package:example_crud/src/domain/usecases/update_todo.dart';
import 'package:example_crud/src/presentation/bloc/todos_bloc.dart';
import 'package:example_crud/src/presentation/pages/todos_page.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

const FeatureFlag<bool> exampleCrudEnabled = FeatureFlag(
  'example_crud.enabled',
  true,
  description: 'Example todos CRUD',
);

const FeatureFlag<bool> exampleCrudMockApi = FeatureFlag(
  'example_crud.mock_api',
  false,
  description: 'Fake in-memory todos API (restart to apply)',
  remote: false,
);

abstract final class TodoRoutes {
  static const todos = '/todos';
}

class ExampleCrudModule extends FeatureModule {
  @override
  String get name => 'example_crud';

  @override
  FeatureFlag<bool> get enabledFlag => exampleCrudEnabled;

  @override
  List<FeatureFlag<Object>> get flags => [
    exampleCrudEnabled,
    exampleCrudMockApi,
  ];

  @override
  void registerDependencies(GetIt di) {
    di
      ..registerLazySingleton<TodoRemoteDataSource>(
        () => di<FlagService>().isEnabled(exampleCrudMockApi)
            ? FakeTodoRemoteDataSource()
            : TodoApi(di<Dio>()),
      )
      ..registerLazySingleton<TodoRepository>(() => TodoRepositoryImpl(di()))
      ..registerFactory(() => GetTodos(di()))
      ..registerFactory(() => AddTodo(di()))
      ..registerFactory(() => UpdateTodo(di()))
      ..registerFactory(() => DeleteTodo(di()))
      ..registerFactory(
        () => TodosBloc(
          getTodos: di(),
          addTodo: di(),
          updateTodo: di(),
          deleteTodo: di(),
        ),
      );
  }

  @override
  List<RouteBase> get routes => [
    GoRoute(path: TodoRoutes.todos, builder: (_, _) => const TodosPage()),
  ];

  @override
  List<NavEntry> get navEntries => [
    NavEntry(
      path: TodoRoutes.todos,
      icon: Icons.checklist,
      label: (context) => context.l10n.example_crud_title,
    ),
  ];
}

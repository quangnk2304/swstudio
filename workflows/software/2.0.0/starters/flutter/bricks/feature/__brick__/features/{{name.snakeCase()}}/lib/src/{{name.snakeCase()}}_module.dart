import 'package:core_network/core_network.dart';
import 'package:feature_kit/feature_kit.dart';
{{#list}}import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';
{{/list}}import 'package:{{name.snakeCase()}}/src/data/datasources/fake_{{entity.snakeCase()}}_remote_data_source.dart';
import 'package:{{name.snakeCase()}}/src/data/datasources/{{entity.snakeCase()}}_remote_data_source.dart';
import 'package:{{name.snakeCase()}}/src/data/repositories/{{entity.snakeCase()}}_repository_impl.dart';
import 'package:{{name.snakeCase()}}/src/domain/repositories/{{entity.snakeCase()}}_repository.dart';
{{#list}}import 'package:{{name.snakeCase()}}/src/domain/usecases/get_{{entity.snakeCase()}}_list.dart';
import 'package:{{name.snakeCase()}}/src/presentation/bloc/{{entity.snakeCase()}}_list_bloc.dart';
import 'package:{{name.snakeCase()}}/src/presentation/pages/{{entity.snakeCase()}}_list_page.dart';
{{/list}}{{#detail}}import 'package:{{name.snakeCase()}}/src/domain/usecases/get_{{entity.snakeCase()}}.dart';
import 'package:{{name.snakeCase()}}/src/presentation/bloc/{{entity.snakeCase()}}_detail_bloc.dart';
import 'package:{{name.snakeCase()}}/src/presentation/pages/{{entity.snakeCase()}}_detail_page.dart';
{{/detail}}
const FeatureFlag<bool> {{name.camelCase()}}Enabled = FeatureFlag(
  '{{name.snakeCase()}}.enabled',
  true,
  description: '{{name.sentenceCase()}} feature',
);

const FeatureFlag<bool> {{name.camelCase()}}MockApi = FeatureFlag(
  '{{name.snakeCase()}}.mock_api',
  false,
  description: 'Fake in-memory {{name.sentenceCase()}} API (restart to apply)',
  remote: false,
);

/// Paths of this feature. Other features navigate with these, never with
/// string literals.
abstract final class {{name.pascalCase()}}Routes {
  static const root = '/{{name.paramCase()}}';
{{#detail}}  static const detailPattern = '$root/:id';

  static String detail(String id) => '$root/$id';
{{/detail}}}

class {{name.pascalCase()}}Module extends FeatureModule {
  @override
  String get name => '{{name.snakeCase()}}';

  @override
  FeatureFlag<bool> get enabledFlag => {{name.camelCase()}}Enabled;

  @override
  List<FeatureFlag<Object>> get flags => [{{name.camelCase()}}Enabled, {{name.camelCase()}}MockApi];

  @override
  void registerDependencies(GetIt di) {
    di
      ..registerLazySingleton<{{entity.pascalCase()}}RemoteDataSource>(
        () => di<FlagService>().isEnabled({{name.camelCase()}}MockApi)
            ? Fake{{entity.pascalCase()}}RemoteDataSource()
            : {{entity.pascalCase()}}Api(di<Dio>()),
      )
      ..registerLazySingleton<{{entity.pascalCase()}}Repository>(() => {{entity.pascalCase()}}RepositoryImpl(di()))
{{#list}}      ..registerFactory(() => Get{{entity.pascalCase()}}List(di()))
      ..registerFactory(() => {{entity.pascalCase()}}ListBloc(di()))
{{/list}}{{#detail}}      ..registerFactory(() => Get{{entity.pascalCase()}}(di()))
      ..registerFactory(() => {{entity.pascalCase()}}DetailBloc(di()))
{{/detail}}      ;
  }

  @override
  List<RouteBase> get routes => [
{{#list}}    GoRoute(
      path: {{name.pascalCase()}}Routes.root,
      builder: (_, _) => const {{entity.pascalCase()}}ListPage(),
    ),
{{/list}}{{#detail}}    GoRoute(
      path: {{name.pascalCase()}}Routes.detailPattern,
      builder: (_, state) => {{entity.pascalCase()}}DetailPage(id: state.pathParameters['id']!),
    ),
{{/detail}}  ];
{{#list}}
  @override
  List<NavEntry> get navEntries => [
    NavEntry(
      path: {{name.pascalCase()}}Routes.root,
      // TODO(template): pick an icon that fits the feature.
      icon: Icons.widgets_outlined,
      label: (context) => context.l10n.{{name.snakeCase()}}_title,
    ),
  ];
{{/list}}}

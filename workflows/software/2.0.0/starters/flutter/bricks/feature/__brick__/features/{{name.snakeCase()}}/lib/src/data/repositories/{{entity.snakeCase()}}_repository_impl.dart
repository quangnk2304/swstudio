import 'package:core/core.dart';
import 'package:core_network/core_network.dart';
import 'package:{{name.snakeCase()}}/src/data/datasources/{{entity.snakeCase()}}_remote_data_source.dart';
import 'package:{{name.snakeCase()}}/src/data/models/{{entity.snakeCase()}}_dto.dart';
import 'package:{{name.snakeCase()}}/src/domain/entities/{{entity.snakeCase()}}.dart';
import 'package:{{name.snakeCase()}}/src/domain/repositories/{{entity.snakeCase()}}_repository.dart';

class {{entity.pascalCase()}}RepositoryImpl implements {{entity.pascalCase()}}Repository {
  const new(this._remote);

  final {{entity.pascalCase()}}RemoteDataSource _remote;
{{#list}}
  @override
  Future<Result<List<{{entity.pascalCase()}}>>> getAll() => guard(
    () async => [for (final dto in await _remote.getAll()) dto.toEntity()],
  );
{{/list}}{{#detail}}
  @override
  Future<Result<{{entity.pascalCase()}}>> getById(String id) =>
      guard(() async => (await _remote.getById(id)).toEntity());
{{/detail}}}

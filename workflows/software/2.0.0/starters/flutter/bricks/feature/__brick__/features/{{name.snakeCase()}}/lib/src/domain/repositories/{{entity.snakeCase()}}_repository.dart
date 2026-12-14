import 'package:core/core.dart';
import 'package:{{name.snakeCase()}}/src/domain/entities/{{entity.snakeCase()}}.dart';

abstract interface class {{entity.pascalCase()}}Repository {
{{#list}}  Future<Result<List<{{entity.pascalCase()}}>>> getAll();
{{/list}}{{#detail}}  Future<Result<{{entity.pascalCase()}}>> getById(String id);
{{/detail}}}

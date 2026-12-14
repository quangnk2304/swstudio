import 'package:core_network/core_network.dart';
import 'package:{{name.snakeCase()}}/src/data/datasources/{{entity.snakeCase()}}_remote_data_source.dart';
import 'package:{{name.snakeCase()}}/src/data/models/{{entity.snakeCase()}}_dto.dart';

/// In-memory backend for flag `{{name.snakeCase()}}.mock_api`.
/// Replace the sample data with realistic values from the spec.
class Fake{{entity.pascalCase()}}RemoteDataSource implements {{entity.pascalCase()}}RemoteDataSource {
  static const items = [
    {{entity.pascalCase()}}Dto(id: '1', title: 'First {{entity.lowerCase()}}'),
    {{entity.pascalCase()}}Dto(id: '2', title: 'Second {{entity.lowerCase()}}'),
  ];
{{#list}}
  @override
  Future<List<{{entity.pascalCase()}}Dto>> getAll() async => items;
{{/list}}{{#detail}}
  @override
  Future<{{entity.pascalCase()}}Dto> getById(String id) async {
    for (final item in items) {
      if (item.id == id) return item;
    }
    final req = RequestOptions(path: '${{{entity.pascalCase()}}Api.path}/$id');
    throw DioException(
      requestOptions: req,
      type: DioExceptionType.badResponse,
      response: Response(requestOptions: req, statusCode: 404),
    );
  }
{{/detail}}}

import 'package:core_network/core_network.dart';
import 'package:{{name.snakeCase()}}/src/data/models/{{entity.snakeCase()}}_dto.dart';

/// Throws [DioException]; the repository maps it to a Failure.
abstract interface class {{entity.pascalCase()}}RemoteDataSource {
{{#list}}  Future<List<{{entity.pascalCase()}}Dto>> getAll();
{{/list}}{{#detail}}  Future<{{entity.pascalCase()}}Dto> getById(String id);
{{/detail}}}

// TODO(template): set the real endpoints from the spec, then delete this.
class {{entity.pascalCase()}}Api implements {{entity.pascalCase()}}RemoteDataSource {
  const new(this._dio);

  static const path = '/{{name.paramCase()}}';

  final Dio _dio;
{{#list}}
  @override
  Future<List<{{entity.pascalCase()}}Dto>> getAll() async {
    final res = await _dio.get<List<dynamic>>(path);
    return [
      for (final json in res.data!)
        {{entity.pascalCase()}}Dto.fromJson(json as Map<String, dynamic>),
    ];
  }
{{/list}}{{#detail}}
  @override
  Future<{{entity.pascalCase()}}Dto> getById(String id) async {
    final res = await _dio.get<Map<String, dynamic>>('$path/$id');
    return {{entity.pascalCase()}}Dto.fromJson(res.data!);
  }
{{/detail}}}

import 'package:core_network/core_network.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:test_utils/test_utils.dart';
import 'package:{{name.snakeCase()}}/src/data/datasources/{{entity.snakeCase()}}_remote_data_source.dart';

void main() {
  const json = {'id': '1', 'title': 'A'};
  final http = FakeHttpAdapter({
    'GET ${{{entity.pascalCase()}}Api.path}': (200, [json]),
    'GET ${{{entity.pascalCase()}}Api.path}/1': (200, json),
  });
  final api = {{entity.pascalCase()}}Api(Dio()..httpClientAdapter = http);
{{#list}}
  test('getAll parses the list endpoint', () async {
    expect((await api.getAll()).single.title, 'A');
  });
{{/list}}{{#detail}}
  test('getById parses the item endpoint', () async {
    expect((await api.getById('1')).title, 'A');
  });
{{/detail}}}

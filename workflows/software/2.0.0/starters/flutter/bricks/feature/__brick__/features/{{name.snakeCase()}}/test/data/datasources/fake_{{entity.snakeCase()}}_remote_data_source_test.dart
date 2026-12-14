import 'package:core_network/core_network.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:{{name.snakeCase()}}/src/data/datasources/fake_{{entity.snakeCase()}}_remote_data_source.dart';

void main() {
  final fake = Fake{{entity.pascalCase()}}RemoteDataSource();
{{#list}}
  test('lists the sample items', () async {
    expect(await fake.getAll(), Fake{{entity.pascalCase()}}RemoteDataSource.items);
  });
{{/list}}{{#detail}}
  test('finds by id and 404s for unknown ids', () async {
    expect((await fake.getById('1')).id, '1');
    await expectLater(
      fake.getById('missing'),
      throwsA(
        isA<DioException>().having(
          (e) => e.response?.statusCode,
          'status',
          404,
        ),
      ),
    );
  });
{{/detail}}}

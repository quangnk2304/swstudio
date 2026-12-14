import 'package:core/core.dart';
import 'package:core_network/core_network.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:{{name.snakeCase()}}/src/data/models/{{entity.snakeCase()}}_dto.dart';
import 'package:{{name.snakeCase()}}/src/data/repositories/{{entity.snakeCase()}}_repository_impl.dart';

import '../../mocks.dart';

void main() {
  late Mock{{entity.pascalCase()}}Remote remote;

  setUp(() => remote = Mock{{entity.pascalCase()}}Remote());

  DioException offline() => DioException(
    requestOptions: RequestOptions(),
    type: DioExceptionType.connectionError,
  );
{{#list}}
  test('getAll maps DTOs to entities', () async {
    when(remote.getAll).thenAnswer(
      (_) async => [const {{entity.pascalCase()}}Dto(id: '1', title: 'A')],
    );
    expect(await {{entity.pascalCase()}}RepositoryImpl(remote).getAll(), const Ok([sample]));
  });

  test('getAll maps network errors to NetworkFailure', () async {
    when(remote.getAll).thenThrow(offline());
    final r = await {{entity.pascalCase()}}RepositoryImpl(remote).getAll();
    expect(r.fold((f) => f, (_) => null), isA<NetworkFailure>());
  });
{{/list}}{{#detail}}
  test('getById maps the DTO', () async {
    when(() => remote.getById('1')).thenAnswer(
      (_) async => const {{entity.pascalCase()}}Dto(id: '1', title: 'A'),
    );
    expect(await {{entity.pascalCase()}}RepositoryImpl(remote).getById('1'), const Ok(sample));
  });

  test('getById maps network errors to NetworkFailure', () async {
    when(() => remote.getById('1')).thenThrow(offline());
    final r = await {{entity.pascalCase()}}RepositoryImpl(remote).getById('1');
    expect(r.fold((f) => f, (_) => null), isA<NetworkFailure>());
  });
{{/detail}}}

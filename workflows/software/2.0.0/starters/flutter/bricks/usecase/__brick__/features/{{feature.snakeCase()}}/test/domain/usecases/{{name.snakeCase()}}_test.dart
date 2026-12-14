import 'package:core/core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:{{feature.snakeCase()}}/src/domain/usecases/{{name.snakeCase()}}.dart';

import '../../mocks.dart';

void main() {
  test('delegates to repository', () async {
    final repo = Mock{{repository.pascalCase()}}Repository();
    when(repo.{{method}}).thenAnswer((_) async => const Ok(null));
    expect((await {{name.pascalCase()}}(repo)()).isOk, isTrue);
  });
}

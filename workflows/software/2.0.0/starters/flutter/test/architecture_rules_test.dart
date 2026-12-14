import 'package:test/test.dart';

import '../tool/src/architecture_rules.dart';

void main() {
  const features = {'auth', 'home'};

  test('domain cannot import flutter, dio or data layer', () {
    final v = checkFile('features/auth/lib/src/domain/usecases/login.dart', '''
import 'package:flutter/material.dart';
import 'package:auth/src/data/models/user_dto.dart';
import 'package:core/core.dart';
''', features);
    expect(v, hasLength(2));
  });

  test('presentation cannot import data layer', () {
    final v = checkFile(
      'features/auth/lib/src/presentation/bloc/login_cubit.dart',
      "import 'package:auth/src/data/repositories/auth_repository_impl.dart';",
      features,
    );
    expect(v, hasLength(1));
  });

  test('cross-feature src import is rejected, public API is allowed', () {
    const path = 'features/home/lib/src/presentation/pages/home_page.dart';
    expect(
      checkFile(path, "import 'package:auth/src/domain/user.dart';", features),
      hasLength(1),
    );
    expect(
      checkFile(path, "import 'package:auth/auth.dart';", features),
      isEmpty,
    );
  });

  test('app may not reach into feature src', () {
    expect(
      checkFile(
        'apps/app/lib/main.dart',
        "import 'package:auth/src/di/auth_module.dart';",
        features,
      ),
      hasLength(1),
    );
  });

  test('brick TODOs must be resolved in features', () {
    const todo = '// TODO(template): set the real endpoint';
    expect(
      checkFile('features/a/lib/src/data/x.dart', todo, features),
      hasLength(1),
    );
    expect(checkFile('tool/x.dart', todo, features), isEmpty);
  });

  test('Cubit is rejected, Bloc is allowed', () {
    const path = 'features/auth/lib/src/presentation/bloc/x.dart';
    expect(
      checkFile(path, 'class A extends Cubit<int> {}', features),
      hasLength(1),
    );
    expect(
      checkFile(path, 'class A extends Bloc<E, int> {}', features),
      isEmpty,
    );
  });

  test('missingTests requires mirrored test, skips state and generated', () {
    final missing = missingTests({
      'features/auth/lib/src/domain/usecases/login.dart',
      'features/auth/test/domain/usecases/login_test.dart',
      'features/auth/lib/src/data/repositories/auth_repository_impl.dart',
      'features/auth/lib/src/presentation/bloc/login_state.dart',
      'features/auth/lib/src/presentation/bloc/login_cubit.freezed.dart',
      'features/auth/lib/src/presentation/pages/login_page.dart',
    });
    expect(missing, hasLength(1));
    expect(missing.single, contains('auth_repository_impl_test.dart'));
  });
}

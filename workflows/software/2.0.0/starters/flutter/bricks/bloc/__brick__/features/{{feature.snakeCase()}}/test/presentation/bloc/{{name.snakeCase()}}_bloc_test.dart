import 'package:bloc_test/bloc_test.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:{{feature.snakeCase()}}/src/presentation/bloc/{{name.snakeCase()}}_bloc.dart';
import 'package:{{feature.snakeCase()}}/src/presentation/bloc/{{name.snakeCase()}}_event.dart';
import 'package:{{feature.snakeCase()}}/src/presentation/bloc/{{name.snakeCase()}}_state.dart';

void main() {
  blocTest<{{name.pascalCase()}}Bloc, {{name.pascalCase()}}State>(
    'requested goes loading then ready',
    build: {{name.pascalCase()}}Bloc.new,
    act: (b) => b.add(const {{name.pascalCase()}}Event.requested()),
    expect: () => const [
      {{name.pascalCase()}}State(status: LoadStatus.loading),
      {{name.pascalCase()}}State(status: LoadStatus.ready),
    ],
  );
}

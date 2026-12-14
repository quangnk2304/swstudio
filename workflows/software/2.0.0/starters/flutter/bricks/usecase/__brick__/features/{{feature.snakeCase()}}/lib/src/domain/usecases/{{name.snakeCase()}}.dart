import 'package:core/core.dart';
import 'package:{{feature.snakeCase()}}/src/domain/repositories/{{repository.snakeCase()}}_repository.dart';

// TODO(template): stub. Set params and return type, validate input with
// ValidationFailure(code), then add `{{method}}` to
// {{repository.pascalCase()}}Repository, its impl and the data sources.
class {{name.pascalCase()}} {
  const new(this._repository);

  final {{repository.pascalCase()}}Repository _repository;

  Future<Result<void>> call() => _repository.{{method}}();
}

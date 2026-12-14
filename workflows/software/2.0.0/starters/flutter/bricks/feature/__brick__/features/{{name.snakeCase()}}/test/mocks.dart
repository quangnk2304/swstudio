import 'package:mocktail/mocktail.dart';
import 'package:{{name.snakeCase()}}/src/data/datasources/{{entity.snakeCase()}}_remote_data_source.dart';
import 'package:{{name.snakeCase()}}/src/domain/entities/{{entity.snakeCase()}}.dart';
import 'package:{{name.snakeCase()}}/src/domain/repositories/{{entity.snakeCase()}}_repository.dart';

class Mock{{entity.pascalCase()}}Repository extends Mock implements {{entity.pascalCase()}}Repository {}

class Mock{{entity.pascalCase()}}Remote extends Mock implements {{entity.pascalCase()}}RemoteDataSource {}

const sample = {{entity.pascalCase()}}(id: '1', title: 'A');

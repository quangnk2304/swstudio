import 'package:example_crud/src/data/datasources/todo_remote_data_source.dart';
import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:example_crud/src/domain/repositories/todo_repository.dart';
import 'package:mocktail/mocktail.dart';

class MockTodoRepository extends Mock implements TodoRepository;

class MockTodoRemote extends Mock implements TodoRemoteDataSource;

const todoA = Todo(id: '1', title: 'A');
const todoB = Todo(id: '2', title: 'B', done: true);

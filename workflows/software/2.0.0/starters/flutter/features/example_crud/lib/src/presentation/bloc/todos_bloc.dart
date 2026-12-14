import 'package:core/core.dart';
import 'package:example_crud/src/domain/entities/todo.dart';
import 'package:example_crud/src/domain/usecases/add_todo.dart';
import 'package:example_crud/src/domain/usecases/delete_todo.dart';
import 'package:example_crud/src/domain/usecases/get_todos.dart';
import 'package:example_crud/src/domain/usecases/update_todo.dart';
import 'package:example_crud/src/presentation/bloc/todos_event.dart';
import 'package:example_crud/src/presentation/bloc/todos_state.dart';
import 'package:feature_kit/feature_kit.dart';

/// Template rule: presentation state is always a Bloc with freezed events.
class TodosBloc extends Bloc<TodosEvent, TodosState> {
  new({
    required this._getTodos,
    required this._addTodo,
    required this._updateTodo,
    required this._deleteTodo,
  }) : super(const TodosState()) {
    // A reload cancels the previous one. Mutations run one at a time so an
    // optimistic rollback never overwrites a later change.
    on<TodosRequested>(_onRequested, transformer: restartable());
    on<TodosEvent>(
      (e, emit) => switch (e) {
        TodoAdded() => _onAdded(e, emit),
        TodoToggled() => _onToggled(e, emit),
        TodoDeleted() => _onDeleted(e, emit),
        // Handled by its own restartable handler above.
        TodosRequested() => Future<void>.value(),
      },
      transformer: sequential(),
    );
  }

  final GetTodos _getTodos;
  final AddTodo _addTodo;
  final UpdateTodo _updateTodo;
  final DeleteTodo _deleteTodo;

  Future<void> _onRequested(TodosRequested e, Emitter<TodosState> emit) async {
    emit(state.copyWith(status: LoadStatus.loading, failure: null));
    final result = await _getTodos();
    emit(switch (result) {
      Ok(:final value) => TodosState(status: LoadStatus.ready, todos: value),
      Err(:final failure) => state.copyWith(
        status: LoadStatus.failure,
        failure: failure,
      ),
    });
  }

  Future<void> _onAdded(TodoAdded e, Emitter<TodosState> emit) async {
    final result = await _addTodo(e.title);
    emit(switch (result) {
      Ok(:final value) => state.copyWith(
        todos: [...state.todos, value],
        failure: null,
      ),
      Err(:final failure) => state.copyWith(failure: failure),
    });
  }

  /// Optimistic: flip now, roll back if the server refuses.
  Future<void> _onToggled(TodoToggled e, Emitter<TodosState> emit) async {
    final before = state.todos;
    final toggled = e.todo.copyWith(done: !e.todo.done);
    emit(state.copyWith(todos: _replace(before, toggled), failure: null));
    final result = await _updateTodo(toggled);
    if (result case Err(:final failure)) {
      emit(state.copyWith(todos: before, failure: failure));
    }
  }

  Future<void> _onDeleted(TodoDeleted e, Emitter<TodosState> emit) async {
    final before = state.todos;
    emit(
      state.copyWith(
        todos: [
          for (final t in before)
            if (t.id != e.id) t,
        ],
        failure: null,
      ),
    );
    final result = await _deleteTodo(e.id);
    if (result case Err(:final failure)) {
      emit(state.copyWith(todos: before, failure: failure));
    }
  }

  static List<Todo> _replace(List<Todo> list, Todo item) => [
    for (final t in list)
      if (t.id == item.id) item else t,
  ];
}

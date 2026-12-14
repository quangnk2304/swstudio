import 'package:feature_kit/feature_kit.dart';
import 'package:{{feature.snakeCase()}}/src/presentation/bloc/{{name.snakeCase()}}_event.dart';
import 'package:{{feature.snakeCase()}}/src/presentation/bloc/{{name.snakeCase()}}_state.dart';

class {{name.pascalCase()}}Bloc
    extends Bloc<{{name.pascalCase()}}Event, {{name.pascalCase()}}State> {
  // TODO(template): inject the use cases this screen needs.
  new() : super(const {{name.pascalCase()}}State()) {
    // restartable: loads/search. droppable: submits. sequential: mutations.
    on<{{name.pascalCase()}}Requested>(_onRequested, transformer: restartable());
  }

  Future<void> _onRequested(
    {{name.pascalCase()}}Requested event,
    Emitter<{{name.pascalCase()}}State> emit,
  ) async {
    emit(state.copyWith(status: LoadStatus.loading, failure: null));
    emit(state.copyWith(status: LoadStatus.ready));
  }
}

import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

part '{{name.snakeCase()}}_state.freezed.dart';

@freezed
abstract class {{name.pascalCase()}}State with _${{name.pascalCase()}}State {
  const factory({
    @Default(LoadStatus.initial) LoadStatus status,
    // TODO(template): the data this screen shows.
    Failure? failure,
  }) = _{{name.pascalCase()}}State;
}

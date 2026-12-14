import 'package:freezed_annotation/freezed_annotation.dart';

part '{{name.snakeCase()}}_event.freezed.dart';

@freezed
sealed class {{name.pascalCase()}}Event with _${{name.pascalCase()}}Event {
  // TODO(template): one factory per user action or trigger.
  const factory requested() = {{name.pascalCase()}}Requested;
}

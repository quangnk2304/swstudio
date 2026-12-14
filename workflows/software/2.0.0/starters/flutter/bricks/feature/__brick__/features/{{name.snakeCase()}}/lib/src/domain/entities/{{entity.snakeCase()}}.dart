import 'package:freezed_annotation/freezed_annotation.dart';

part '{{entity.snakeCase()}}.freezed.dart';

@freezed
abstract class {{entity.pascalCase()}} with _${{entity.pascalCase()}} {
  const factory({required String id, required String title}) = _{{entity.pascalCase()}};
}

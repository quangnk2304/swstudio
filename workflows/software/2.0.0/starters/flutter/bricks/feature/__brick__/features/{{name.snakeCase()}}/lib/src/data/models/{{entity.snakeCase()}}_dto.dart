import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:{{name.snakeCase()}}/src/domain/entities/{{entity.snakeCase()}}.dart';

part '{{entity.snakeCase()}}_dto.freezed.dart';
part '{{entity.snakeCase()}}_dto.g.dart';

@freezed
abstract class {{entity.pascalCase()}}Dto with _${{entity.pascalCase()}}Dto {
  const factory({required String id, required String title}) = _{{entity.pascalCase()}}Dto;

  factory fromJson(Map<String, dynamic> json) => _${{entity.pascalCase()}}DtoFromJson(json);
}

extension {{entity.pascalCase()}}DtoX on {{entity.pascalCase()}}Dto {
  {{entity.pascalCase()}} toEntity() => {{entity.pascalCase()}}(id: id, title: title);
}

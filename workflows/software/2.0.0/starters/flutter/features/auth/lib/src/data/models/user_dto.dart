import 'package:auth/src/domain/entities/user.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

part 'user_dto.freezed.dart';
part 'user_dto.g.dart';

@freezed
abstract class UserDto with _$UserDto {
  const factory({
    required String id,
    required String email,
    required String name,
  }) = _UserDto;

  factory fromJson(Map<String, dynamic> json) => _$UserDtoFromJson(json);

  factory fromEntity(User user) =>
      UserDto(id: user.id, email: user.email, name: user.name);
}

extension UserDtoX on UserDto {
  User toEntity() => User(id: id, email: email, name: name);
}

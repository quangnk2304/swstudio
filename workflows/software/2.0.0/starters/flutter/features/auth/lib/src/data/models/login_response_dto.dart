import 'package:auth/src/data/models/user_dto.dart';
import 'package:freezed_annotation/freezed_annotation.dart';

part 'login_response_dto.freezed.dart';
part 'login_response_dto.g.dart';

@freezed
abstract class LoginResponseDto with _$LoginResponseDto {
  const factory({
    required String accessToken,
    required UserDto user,
    String? refreshToken,
  }) = _LoginResponseDto;

  factory fromJson(Map<String, dynamic> json) =>
      _$LoginResponseDtoFromJson(json);
}

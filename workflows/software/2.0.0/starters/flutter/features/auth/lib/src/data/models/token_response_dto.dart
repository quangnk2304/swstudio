import 'package:freezed_annotation/freezed_annotation.dart';

part 'token_response_dto.freezed.dart';
part 'token_response_dto.g.dart';

@freezed
abstract class TokenResponseDto with _$TokenResponseDto {
  const factory({required String accessToken, String? refreshToken}) =
      _TokenResponseDto;

  factory fromJson(Map<String, dynamic> json) =>
      _$TokenResponseDtoFromJson(json);
}

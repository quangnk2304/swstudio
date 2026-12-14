import 'package:auth/src/data/models/login_response_dto.dart';
import 'package:auth/src/data/models/user_dto.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('parses login response and maps to entity', () {
    final dto = LoginResponseDto.fromJson({
      'accessToken': 't',
      'user': {'id': '1', 'email': 'a@b.co', 'name': 'a'},
    });
    expect(dto.refreshToken, isNull);
    expect(dto.user.toEntity().email, 'a@b.co');
    expect(UserDto.fromJson(dto.user.toJson()), dto.user);
  });

  test('throws on missing field so guard() can map it', () {
    expect(() => UserDto.fromJson({'id': '1'}), throwsA(isA<TypeError>()));
  });
}

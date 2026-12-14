import 'package:freezed_annotation/freezed_annotation.dart';

part 'user.freezed.dart';

@freezed
abstract class User with _$User {
  const factory({
    required String id,
    required String email,
    required String name,
  }) = _User;
}

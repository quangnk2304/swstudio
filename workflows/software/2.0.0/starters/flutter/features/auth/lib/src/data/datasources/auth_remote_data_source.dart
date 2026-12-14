import 'package:auth/src/data/models/login_response_dto.dart';
import 'package:auth/src/data/models/token_response_dto.dart';
import 'package:auth/src/data/models/user_dto.dart';
import 'package:core_network/core_network.dart';

/// Throws [DioException]; the repository maps it to a Failure.
abstract interface class AuthRemoteDataSource {
  Future<LoginResponseDto> login(String email, String password);
  Future<TokenResponseDto> refresh(String refreshToken);
  Future<UserDto> me();
  Future<void> logout();
}

/// Endpoints: `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`,
/// `POST /auth/logout`. Adjust paths and fields to the project's API.
class AuthApi implements AuthRemoteDataSource {
  const new(this._dio);

  final Dio _dio;

  @override
  Future<LoginResponseDto> login(String email, String password) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/auth/login',
      data: {'email': email, 'password': password},
      options: Options(extra: {AuthInterceptor.skipAuth: true}),
    );
    return LoginResponseDto.fromJson(res.data!);
  }

  @override
  Future<TokenResponseDto> refresh(String refreshToken) async {
    final res = await _dio.post<Map<String, dynamic>>(
      '/auth/refresh',
      data: {'refreshToken': refreshToken},
      options: Options(extra: {AuthInterceptor.skipAuth: true}),
    );
    return TokenResponseDto.fromJson(res.data!);
  }

  @override
  Future<UserDto> me() async {
    final res = await _dio.get<Map<String, dynamic>>('/auth/me');
    return UserDto.fromJson(res.data!);
  }

  /// A 401 here must not trigger another sign out.
  @override
  Future<void> logout() => _dio.post<void>(
    '/auth/logout',
    options: Options(extra: {AuthInterceptor.ignoreUnauthorized: true}),
  );
}

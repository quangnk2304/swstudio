import 'package:dio/dio.dart';

/// Returns the current access token, or null when signed out.
typedef TokenProvider = Future<String?> Function();

/// Returns a fresh access token (and saves it), or null when the session
/// cannot be renewed.
typedef TokenRefresher = Future<String?> Function();

/// Adds `Authorization: Bearer`. On 401 it refreshes the token once
/// (single flight for parallel requests) and retries; if that fails it
/// calls [onUnauthorized].
///
/// Request `extra` keys:
/// - [skipAuth]: no header, no refresh, no report (login, refresh).
/// - [ignoreUnauthorized]: header sent, but a 401 is returned as is
///   (logout), so signing out can never loop on an expired token.
class AuthInterceptor extends Interceptor {
  new(
    this._tokenProvider, {
    required Dio retryClient,
    this.refreshToken,
    this.onUnauthorized,
  }) : _dio = retryClient;

  static const skipAuth = 'skipAuth';
  static const ignoreUnauthorized = 'ignoreUnauthorized';
  static const _retried = 'authRetried';

  final TokenProvider _tokenProvider;
  final Dio _dio;
  final TokenRefresher? refreshToken;
  final void Function()? onUnauthorized;
  Future<String?>? _refreshing;

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    if (options.extra[skipAuth] != true) {
      final token = await _tokenProvider();
      if (token != null && token.isNotEmpty) {
        options.headers['Authorization'] = 'Bearer $token';
      }
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final options = err.requestOptions;
    if (err.response?.statusCode != 401 ||
        options.extra[skipAuth] == true ||
        options.extra[ignoreUnauthorized] == true) {
      return handler.next(err);
    }
    final refresher = refreshToken;
    if (refresher != null && options.extra[_retried] != true) {
      final token = await (_refreshing ??= _refresh(refresher));
      if (token != null && token.isNotEmpty) {
        options.extra[_retried] = true;
        try {
          return handler.resolve(await _dio.fetch<dynamic>(options));
        } on DioException catch (e) {
          // The retry ran through this interceptor and reported already.
          return handler.next(e);
        }
      }
    }
    onUnauthorized?.call();
    handler.next(err);
  }

  Future<String?> _refresh(TokenRefresher refresher) async {
    try {
      return await refresher();
    } on Object {
      return null;
    } finally {
      _refreshing = null;
    }
  }
}

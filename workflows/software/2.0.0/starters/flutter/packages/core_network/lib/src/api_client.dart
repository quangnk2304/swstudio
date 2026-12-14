import 'package:core/core.dart';
import 'package:core_network/src/auth_interceptor.dart';
import 'package:core_network/src/safe_log_interceptor.dart';
import 'package:dio/dio.dart';

final _log = Logger('http');

/// Builds the app-wide [Dio]. One instance per base URL.
///
/// [logBodies] logs redacted bodies; keep it off outside dev.
Dio createDio({
  required String baseUrl,
  TokenProvider? tokenProvider,
  TokenRefresher? refreshToken,
  void Function()? onUnauthorized,
  bool logBodies = false,
  Duration timeout = const Duration(seconds: 20),
}) {
  final dio = Dio(
    BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: timeout,
      receiveTimeout: timeout,
      sendTimeout: timeout,
      contentType: Headers.jsonContentType,
    ),
  );
  if (tokenProvider != null) {
    dio.interceptors.add(
      AuthInterceptor(
        tokenProvider,
        retryClient: dio,
        refreshToken: refreshToken,
        onUnauthorized: onUnauthorized,
      ),
    );
  }
  dio.interceptors.add(SafeLogInterceptor(_log.fine, logBodies: logBodies));
  return dio;
}

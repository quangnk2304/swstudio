import 'package:core/core.dart';
import 'package:dio/dio.dart';

/// Maps transport errors to domain [Failure]s.
Failure mapDioException(DioException e) {
  switch (e.type) {
    case DioExceptionType.connectionTimeout:
    case DioExceptionType.sendTimeout:
    case DioExceptionType.receiveTimeout:
    case DioExceptionType.connectionError:
      return NetworkFailure('Network unavailable', e);
    case DioExceptionType.badResponse:
      final status = e.response?.statusCode;
      if (status == 401) return UnauthorizedFailure('Unauthorized', e);
      final serverMessage = _serverMessage(e.response?.data);
      return ServerFailure(
        serverMessage ?? 'Server error ($status)',
        statusCode: status,
        serverMessage: serverMessage,
        cause: e,
      );
    case DioExceptionType.transformTimeout:
    case DioExceptionType.cancel:
    case DioExceptionType.badCertificate:
    case DioExceptionType.unknown:
      return UnknownFailure(e.message ?? 'Unknown network error', cause: e);
  }
}

String? _serverMessage(Object? data) {
  if (data is Map) {
    final message = data['message'] ?? data['error'];
    if (message is String && message.isNotEmpty) return message;
  }
  return null;
}

/// Runs [call] and converts any error into an [Err]. Use in repositories:
///
/// ```dart
/// Future<Result<User>> me() => guard(() async => (await _ds.me()).toEntity());
/// ```
Future<Result<T>> guard<T>(Future<T> Function() call) async {
  try {
    return Ok(await call());
  } on DioException catch (e) {
    return Err(mapDioException(e));
  } on FormatException catch (e) {
    return Err(UnknownFailure('Bad response format: ${e.message}', cause: e));
    // DTO fromJson casts throw TypeError on unexpected shapes.
    // ignore: avoid_catching_errors
  } on TypeError catch (e) {
    return Err(UnknownFailure('Bad response shape', cause: e));
  } on Exception catch (e) {
    // Storage, platform channel, etc. Repositories must never throw.
    return Err(UnknownFailure('$e', cause: e));
  }
}

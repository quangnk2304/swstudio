import 'package:core/core.dart';
import 'package:core_network/core_network.dart';
import 'package:test/test.dart';

DioException _bad(int status, [Object? data]) {
  final req = RequestOptions(path: '/x');
  return DioException(
    requestOptions: req,
    type: DioExceptionType.badResponse,
    response: Response(requestOptions: req, statusCode: status, data: data),
  );
}

void main() {
  group('mapDioException', () {
    test('timeouts and connection errors become NetworkFailure', () {
      for (final type in [
        DioExceptionType.connectionTimeout,
        DioExceptionType.receiveTimeout,
        DioExceptionType.connectionError,
      ]) {
        final e = DioException(requestOptions: RequestOptions(), type: type);
        expect(mapDioException(e), isA<NetworkFailure>());
      }
    });

    test('401 becomes UnauthorizedFailure', () {
      expect(mapDioException(_bad(401)), isA<UnauthorizedFailure>());
    });

    test('other status becomes ServerFailure with server message', () {
      final f = mapDioException(_bad(422, {'message': 'Email taken'}));
      expect(f, isA<ServerFailure>());
      expect((f as ServerFailure).statusCode, 422);
      expect(f.message, 'Email taken');
      expect(f.serverMessage, 'Email taken');
    });

    test('no body keeps a log message but no user message', () {
      final f = mapDioException(_bad(404)) as ServerFailure;
      expect(f.message, 'Server error (404)');
      expect(f.serverMessage, isNull);
    });
  });

  group('guard', () {
    test('wraps value in Ok', () async {
      expect(await guard(() async => 1), const Ok(1));
    });

    test('maps DioException to Err', () async {
      final r = await guard<int>(() => throw _bad(500));
      expect(r.fold((f) => f, (_) => null), isA<ServerFailure>());
    });

    test('maps any other Exception instead of throwing', () async {
      final r = await guard<int>(() => throw Exception('keychain locked'));
      expect(r.fold((f) => f, (_) => null), isA<UnknownFailure>());
    });

    test('maps parse errors to UnknownFailure', () async {
      final r = await guard<int>(() => throw const FormatException('bad'));
      expect(r.fold((f) => f, (_) => null), isA<UnknownFailure>());
    });
  });
}

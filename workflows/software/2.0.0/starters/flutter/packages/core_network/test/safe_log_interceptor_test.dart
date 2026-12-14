import 'package:core_network/core_network.dart';
import 'package:test/test.dart';

class _Echo implements HttpClientAdapter {
  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async => ResponseBody.fromString(
    '{"accessToken":"abc","user":{"name":"a"}}',
    200,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );

  @override
  void close({bool force = false}) {}
}

void main() {
  test('redact masks sensitive keys at any depth', () {
    expect(
      SafeLogInterceptor.redact({
        'email': 'a@b.co',
        'password': 'pw',
        'nested': {
          'refresh_token': 'r',
          'items': [
            {'cardNumber': '4111'},
          ],
        },
      }),
      {
        'email': 'a@b.co',
        'password': '***',
        'nested': {
          'refresh_token': '***',
          'items': [
            {'cardNumber': '***'},
          ],
        },
      },
    );
  });

  test('never logs headers, redacts bodies and query', () async {
    final lines = <String>[];
    final dio = Dio(BaseOptions(baseUrl: 'https://x'))
      ..httpClientAdapter = _Echo()
      ..interceptors.add(SafeLogInterceptor(lines.add, logBodies: true));
    await dio.post<void>(
      '/login?token=t1&page=2',
      data: {'email': 'a@b.co', 'password': 'secret-pw'},
      options: Options(headers: {'Authorization': 'Bearer t1'}),
    );
    final log = lines.join('\n');
    expect(log, isNot(contains('secret-pw')));
    expect(log, isNot(contains('t1')));
    expect(log, isNot(contains('abc')));
    expect(log, contains('page=2'));
    expect(log, contains('a@b.co'));
  });

  test('bodies are off by default', () async {
    final lines = <String>[];
    final dio = Dio(BaseOptions(baseUrl: 'https://x'))
      ..httpClientAdapter = _Echo()
      ..interceptors.add(SafeLogInterceptor(lines.add));
    await dio.post<void>('/x', data: {'email': 'a@b.co'});
    expect(lines.join(), isNot(contains('a@b.co')));
  });
}

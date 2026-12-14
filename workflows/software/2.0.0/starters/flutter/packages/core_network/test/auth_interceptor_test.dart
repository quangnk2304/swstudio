import 'package:core_network/core_network.dart';
import 'package:test/test.dart';

/// 200 only for `Bearer <valid>`, 401 otherwise. Records every request.
class _Server implements HttpClientAdapter {
  new() : valid = 'good';

  String valid;
  final requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    final ok = options.headers['Authorization'] == 'Bearer $valid';
    return ResponseBody.fromString(
      '{}',
      ok ? 200 : 401,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  late String? token;
  late _Server server;
  late int unauthorized;

  setUp(() {
    token = 'good';
    server = _Server();
    unauthorized = 0;
  });

  Dio build({TokenRefresher? refresh}) => createDio(
    baseUrl: 'https://x',
    tokenProvider: () async => token,
    refreshToken: refresh,
    onUnauthorized: () => unauthorized++,
  )..httpClientAdapter = server;

  test('adds bearer token', () async {
    await build().get<void>('/me');
    expect(server.requests.single.headers['Authorization'], 'Bearer good');
  });

  test('skipAuth leaves header out', () async {
    await expectLater(
      build().post<void>(
        '/login',
        options: Options(extra: {AuthInterceptor.skipAuth: true}),
      ),
      throwsA(isA<DioException>()),
    );
    expect(
      server.requests.single.headers.containsKey('Authorization'),
      isFalse,
    );
    expect(unauthorized, 0);
  });

  test('401 without refresher reports once', () async {
    token = 'expired';
    await expectLater(build().get<void>('/me'), throwsA(isA<DioException>()));
    expect(unauthorized, 1);
  });

  test('401 refreshes once and retries with the new token', () async {
    token = 'expired';
    var refreshes = 0;
    final dio = build(
      refresh: () async {
        refreshes++;
        return token = 'good';
      },
    );
    final res = await dio.get<void>('/me');
    expect(res.statusCode, 200);
    expect(refreshes, 1);
    expect(unauthorized, 0);
  });

  test('parallel 401s share one refresh', () async {
    token = 'expired';
    var refreshes = 0;
    final dio = build(
      refresh: () async {
        refreshes++;
        await Future<void>.delayed(const Duration(milliseconds: 20));
        return token = 'good';
      },
    );
    await Future.wait([dio.get<void>('/a'), dio.get<void>('/b')]);
    expect(refreshes, 1);
  });

  test('failed refresh reports once and does not loop', () async {
    token = 'expired';
    final dio = build(refresh: () async => null);
    await expectLater(dio.get<void>('/me'), throwsA(isA<DioException>()));
    expect(unauthorized, 1);
    expect(server.requests, hasLength(1));
  });

  test('retry rejected again reports once', () async {
    token = 'expired';
    final dio = build(refresh: () async => 'still-bad');
    await expectLater(dio.get<void>('/me'), throwsA(isA<DioException>()));
    expect(unauthorized, 1);
    expect(server.requests, hasLength(2));
  });

  test('ignoreUnauthorized neither refreshes nor reports', () async {
    token = 'expired';
    var refreshes = 0;
    final dio = build(refresh: () async => '${refreshes++}');
    await expectLater(
      dio.post<void>(
        '/logout',
        options: Options(extra: {AuthInterceptor.ignoreUnauthorized: true}),
      ),
      throwsA(isA<DioException>()),
    );
    expect(refreshes, 0);
    expect(unauthorized, 0);
  });
}

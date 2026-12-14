import 'package:dio/dio.dart';
import 'package:feature_flags/feature_flags.dart';
import 'package:test/test.dart';

class _Adapter implements HttpClientAdapter {
  new(this.body);

  final String body;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async => ResponseBody.fromString(
    body,
    200,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );

  @override
  void close({bool force = false}) {}
}

JsonRemoteFlagSource _source(String body) => JsonRemoteFlagSource(
  url: 'https://cdn.example.com/flags.json',
  dio: Dio()..httpClientAdapter = _Adapter(body),
);

void main() {
  test('parses a JSON object', () async {
    expect(await _source('{"a.enabled": true}').fetch(), {'a.enabled': true});
  });

  test('rejects non-object JSON', () async {
    await expectLater(_source('[1,2]').fetch(), throwsFormatException);
  });
}

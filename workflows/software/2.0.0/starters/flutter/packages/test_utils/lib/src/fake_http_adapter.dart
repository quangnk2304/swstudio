import 'dart:convert';

import 'package:dio/dio.dart';

/// Answers requests by `'METHOD /path'` with a status and JSON body, and
/// records them. Use to test `*Api` data sources without a server:
///
/// ```dart
/// final http = FakeHttpAdapter({'GET /todos': (200, [{'id': '1'}])});
/// final api = TodoApi(Dio()..httpClientAdapter = http);
/// ```
class FakeHttpAdapter implements HttpClientAdapter {
  new(this.routes);

  final Map<String, (int, Object?)> routes;
  final requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    final (status, body) =
        routes['${options.method} ${options.path}'] ?? (404, null);
    return ResponseBody.fromString(
      body == null ? '' : jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

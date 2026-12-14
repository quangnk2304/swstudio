import 'package:dio/dio.dart';

/// Logs method, URL and status. Never logs headers. Bodies only when
/// [logBodies], with sensitive keys (password, token, secret, ...)
/// replaced by `***`, also in query parameters.
class SafeLogInterceptor extends Interceptor {
  new(this._log, {this.logBodies = false});

  static final _sensitive = RegExp(
    'pass|token|secret|authorization|otp|pin|cvv|card',
    caseSensitive: false,
  );

  final void Function(String) _log;
  final bool logBodies;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    _log('-> ${options.method} ${_uri(options.uri)}${_body(options.data)}');
    handler.next(options);
  }

  @override
  void onResponse(
    Response<dynamic> response,
    ResponseInterceptorHandler handler,
  ) {
    final o = response.requestOptions;
    _log(
      '<- ${response.statusCode} ${o.method} ${_uri(o.uri)}'
      '${_body(response.data)}',
    );
    handler.next(response);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    final o = err.requestOptions;
    _log(
      'x ${err.response?.statusCode ?? err.type.name} ${o.method} '
      '${_uri(o.uri)}',
    );
    handler.next(err);
  }

  String _body(Object? data) =>
      logBodies && data != null ? ' ${redact(data)}' : '';

  static String _uri(Uri uri) => uri.hasQuery
      ? uri
            .replace(
              queryParameters:
                  redact(uri.queryParameters)! as Map<String, dynamic>,
            )
            .toString()
      : uri.toString();

  /// Recursively masks values whose key looks sensitive.
  static Object? redact(Object? data) => switch (data) {
    final Map<dynamic, dynamic> map => <String, dynamic>{
      for (final MapEntry(:key, :value) in map.entries)
        '$key': _sensitive.hasMatch('$key') ? '***' : redact(value),
    },
    final List<dynamic> list => [for (final v in list) redact(v)],
    _ => data,
  };
}

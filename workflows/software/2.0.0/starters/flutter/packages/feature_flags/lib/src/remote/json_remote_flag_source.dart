import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:feature_flags/src/remote/remote_flag_source.dart';

/// Reads a flat JSON object (`{"auth.enabled": true}`) from any URL:
/// CDN, S3, Gist, or a backend endpoint.
class JsonRemoteFlagSource implements RemoteFlagSource {
  new({required this.url, Dio? dio}) : _dio = dio ?? Dio();

  final String url;
  final Dio _dio;

  @override
  Future<Map<String, Object?>> fetch() async {
    final response = await _dio.get<Object?>(url);
    final data = response.data;
    final decoded = data is String ? jsonDecode(data) : data;
    if (decoded is! Map<String, Object?>) {
      throw const FormatException('Remote flags must be a JSON object');
    }
    return decoded;
  }

  @override
  Stream<Map<String, Object?>> get updates => const Stream.empty();
}

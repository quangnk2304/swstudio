import 'package:feature_flags/src/remote/remote_flag_source.dart';

/// Default: no remote. Only local defaults and overrides apply.
class NoopRemoteFlagSource implements RemoteFlagSource {
  const new();

  @override
  Future<Map<String, Object?>> fetch() async => const {};

  @override
  Stream<Map<String, Object?>> get updates => const Stream.empty();
}

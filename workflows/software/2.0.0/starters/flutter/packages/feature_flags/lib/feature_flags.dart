/// Feature flags: typed definitions, layered resolution, pluggable remote.
///
/// Resolution order: dev override > remote > local default > flag default.
library;

export 'src/feature_flag.dart';
export 'src/flag_service.dart';
export 'src/remote/json_remote_flag_source.dart';
export 'src/remote/noop_remote_flag_source.dart';
export 'src/remote/remote_flag_source.dart';

/// Everything a feature package needs to plug into the app shell.
///
/// Features depend on this instead of get_it / go_router / flutter_bloc
/// directly, so versions stay aligned across the workspace.
library;

export 'package:bloc_concurrency/bloc_concurrency.dart';
export 'package:feature_flags/feature_flags.dart' show FeatureFlag, FlagService;
export 'package:flutter_bloc/flutter_bloc.dart';
export 'package:get_it/get_it.dart';
export 'package:go_router/go_router.dart';

export 'src/appearance.dart';
export 'src/di_context.dart';
export 'src/feature_module.dart';
export 'src/feature_registry.dart';
export 'src/load_status.dart';
export 'src/nav_entry.dart';
export 'src/shell.dart';

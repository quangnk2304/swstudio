import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:get_it/get_it.dart';

extension DiContextX on BuildContext {
  /// Resolves [T] from the container the app shell provides above the
  /// router. Tests provide their own with `RepositoryProvider.value`.
  T di<T extends Object>() => read<GetIt>().get<T>();
}

import 'dart:async';

import 'package:flutter/foundation.dart';

/// Paths owned by the app shell that features may link to.
abstract final class ShellRoutes {
  static const home = '/';
  static const debugFlags = '/debug/flags';
}

/// Turns a stream (e.g. `bloc.stream`) into a [Listenable] for
/// `FeatureModule.refreshListenable`.
class StreamListenable extends ChangeNotifier {
  new(Stream<Object?> stream) {
    _sub = stream.listen((_) => notifyListeners());
  }

  late final StreamSubscription<Object?> _sub;

  @override
  void dispose() {
    unawaited(_sub.cancel());
    super.dispose();
  }
}

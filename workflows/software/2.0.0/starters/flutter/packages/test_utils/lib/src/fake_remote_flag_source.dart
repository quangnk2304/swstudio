import 'dart:async';

import 'package:feature_flags/feature_flags.dart';

/// Controllable [RemoteFlagSource]. Set [error] to make [fetch] throw,
/// call [push] to simulate a realtime update.
class FakeRemoteFlagSource implements RemoteFlagSource {
  new([Map<String, Object?>? values]) : values = {...?values};

  Map<String, Object?> values;
  Exception? error;
  int fetchCount = 0;
  final _updates = StreamController<Map<String, Object?>>.broadcast();

  void push(Map<String, Object?> next) {
    values = next;
    _updates.add(next);
  }

  @override
  Future<Map<String, Object?>> fetch() async {
    fetchCount++;
    if (error case final e?) throw e;
    return values;
  }

  @override
  Stream<Map<String, Object?>> get updates => _updates.stream;
}

import 'dart:async';
import 'dart:convert';

import 'package:feature_flags/feature_flags.dart';
import 'package:test/test.dart';
import 'package:test_utils/test_utils.dart';

const FeatureFlag<bool> _bool = FeatureFlag('f.bool', false);
const FeatureFlag<int> _int = FeatureFlag('f.int', 1);
const FeatureFlag<double> _double = FeatureFlag('f.double', 0.5);
const _map = FeatureFlag<Map<String, Object?>>('f.map', {});

void main() {
  late InMemoryKeyValueStore store;
  late FakeRemoteFlagSource remote;

  setUp(() {
    store = InMemoryKeyValueStore();
    remote = FakeRemoteFlagSource();
  });

  FlagService build({
    Map<String, Object?> local = const {},
    bool overrides = true,
  }) => FlagService(
    store: store,
    remote: remote,
    localDefaults: local,
    allowOverrides: overrides,
  );

  test('falls back to flag default when no layer has the key', () async {
    final s = build();
    await s.init();
    expect(s.isEnabled(_bool), isFalse);
    expect(s.value(_int), 1);
  });

  test('priority: override > remote > local', () async {
    remote.values = {'f.int': 2};
    final s = build(local: {'f.int': 3});
    await s.init();
    expect(s.value(_int), 2);
    await s.setOverride(_int, 9);
    expect(s.value(_int), 9);
    await s.clearOverride(_int);
    expect(s.value(_int), 2);
  });

  test('overrides ignored and rejected when disabled', () async {
    store.values[FlagService.overridesKey] = jsonEncode({'f.bool': true});
    final s = build(overrides: false);
    await s.init();
    expect(s.isEnabled(_bool), isFalse);
    expect(() => s.setOverride(_bool, true), throwsStateError);
  });

  test('coerces Firebase-style strings and num to double', () async {
    remote.values = {
      'f.bool': 'TRUE',
      'f.int': '42',
      'f.double': 2,
      'f.map': '{"a":1}',
    };
    final s = build();
    await s.init();
    expect(s.isEnabled(_bool), isTrue);
    expect(s.value(_int), 42);
    expect(s.value(_double), 2.0);
    expect(s.value(_map), {'a': 1});
  });

  test('invalid remote type falls through to local', () async {
    remote.values = {'f.int': 'abc'};
    final s = build(local: {'f.int': 5});
    await s.init();
    expect(s.value(_int), 5);
  });

  test('failed fetch keeps cached remote values', () async {
    store.values[FlagService.remoteCacheKey] = jsonEncode({'f.bool': true});
    remote.error = Exception('offline');
    final s = build();
    await s.init();
    expect(s.isEnabled(_bool), isTrue);
  });

  test('corrupt cache is ignored', () async {
    store.values[FlagService.remoteCacheKey] = '{not json';
    final s = build();
    await s.init();
    expect(s.isEnabled(_bool), isFalse);
  });

  test('successful fetch is cached', () async {
    remote.values = {'f.bool': true};
    await build().init();
    expect(jsonDecode(store.values[FlagService.remoteCacheKey]!), {
      'f.bool': true,
    });
  });

  test('watch emits current value then pushed updates', () async {
    final s = build();
    await s.init();
    final values = <bool>[];
    final sub = s.watch(_bool).listen(values.add);
    await Future<void>.delayed(Duration.zero);
    remote.push({'f.bool': true});
    await Future<void>.delayed(Duration.zero);
    expect(values, [false, true]);
    await sub.cancel();
    await s.dispose();
  });

  test('remote: false flags ignore remote values', () async {
    const locked = FeatureFlag('f.locked', false, remote: false);
    remote.values = {'f.locked': true};
    final s = build(local: {'f.locked': false});
    await s.init();
    expect(s.isEnabled(locked), isFalse);
    await s.setOverride(locked, true);
    expect(s.isEnabled(locked), isTrue);
  });

  test('with a cache, init does not wait for a slow remote', () async {
    store.values[FlagService.remoteCacheKey] = jsonEncode({'f.bool': true});
    final slow = _SlowRemote();
    final s = FlagService(store: store, remote: slow);
    await s.init().timeout(const Duration(seconds: 1));
    expect(s.isEnabled(_bool), isTrue);
    slow.complete({'f.bool': false});
    await Future<void>.delayed(Duration.zero);
    expect(s.isEnabled(_bool), isFalse);
  });

  test('refreshIfStale fetches only after ttl', () async {
    final s = build();
    await s.init();
    expect(remote.fetchCount, 1);
    await s.refreshIfStale(const Duration(hours: 1));
    expect(remote.fetchCount, 1);
    await s.refreshIfStale(Duration.zero);
    expect(remote.fetchCount, 2);
  });
}

class _SlowRemote implements RemoteFlagSource {
  final _c = Completer<Map<String, Object?>>();

  void complete(Map<String, Object?> v) => _c.complete(v);

  @override
  Future<Map<String, Object?>> fetch() => _c.future;

  @override
  Stream<Map<String, Object?>> get updates => const Stream.empty();
}

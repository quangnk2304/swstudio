import 'package:feature_flags_firebase/feature_flags_firebase.dart';
import 'package:firebase_remote_config/firebase_remote_config.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

class _MockRc extends Mock implements FirebaseRemoteConfig;

class _MockValue extends Mock implements RemoteConfigValue;

RemoteConfigValue _value(String v, ValueSource source) {
  final m = _MockValue();
  when(m.asString).thenReturn(v);
  when(() => m.source).thenReturn(source);
  return m;
}

void main() {
  setUpAll(() {
    registerFallbackValue(
      RemoteConfigSettings(
        fetchTimeout: Duration.zero,
        minimumFetchInterval: Duration.zero,
      ),
    );
  });

  test('returns only remote values as strings', () async {
    final rc = _MockRc();
    when(() => rc.setConfigSettings(any())).thenAnswer((_) async {});
    when(rc.fetchAndActivate).thenAnswer((_) async => true);
    final values = {
      'a.enabled': _value('true', ValueSource.valueRemote),
      'b.enabled': _value('false', ValueSource.valueDefault),
    };
    when(rc.getAll).thenReturn(values);

    final source = FirebaseRemoteFlagSource(remoteConfig: rc);
    expect(await source.fetch(), {'a.enabled': 'true'});
    await source.fetch();
    verify(() => rc.setConfigSettings(any())).called(1);
  });
}

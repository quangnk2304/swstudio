import 'package:core/core.dart';
import 'package:test/test.dart';

void main() {
  const valid = {
    'FLAVOR': 'stg',
    'APP_NAME': 'App STG',
    'API_BASE_URL': 'https://stg.example.com',
    'REMOTE_FLAG_PROVIDER': 'json',
    'REMOTE_FLAG_URL': 'https://cdn.example.com/flags.json',
    'REMOTE_FLAG_TTL_SECONDS': '60',
    'FLAGS': '{"auth.enabled": false}',
  };

  test('parses a full config', () {
    final config = AppConfig.parse(valid);
    expect(config.flavor, Flavor.stg);
    expect(config.remoteFlagProvider, RemoteFlagProvider.json);
    expect(config.remoteFlagTtl, const Duration(seconds: 60));
    expect(config.isProd, isFalse);
    expect(config.localFlags, {'auth.enabled': false});
  });

  test('throws on missing required define', () {
    expect(
      () => AppConfig.parse({...valid, 'API_BASE_URL': ''}),
      throwsStateError,
    );
  });

  test('throws on unknown flavor', () {
    expect(() => AppConfig.parse({...valid, 'FLAVOR': 'qa'}), throwsStateError);
  });

  test('FLAGS must be a JSON object', () {
    expect(() => AppConfig.parse({...valid, 'FLAGS': '[1]'}), throwsStateError);
    expect(() => AppConfig.parse({...valid, 'FLAGS': '{x'}), throwsStateError);
  });

  test('json provider requires url', () {
    expect(
      () => AppConfig.parse({...valid, 'REMOTE_FLAG_URL': ''}),
      throwsStateError,
    );
  });
}

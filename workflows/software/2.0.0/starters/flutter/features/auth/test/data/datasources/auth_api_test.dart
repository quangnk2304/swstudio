import 'package:auth/src/data/datasources/auth_remote_data_source.dart';
import 'package:core_network/core_network.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  const user = {'id': '1', 'email': 'a@b.co', 'name': 'a'};
  late FakeHttpAdapter http;
  late AuthApi api;

  setUp(() {
    http = FakeHttpAdapter({
      'POST /auth/login': (200, {'accessToken': 't', 'user': user}),
      'POST /auth/refresh': (200, {'accessToken': 't2'}),
      'GET /auth/me': (200, user),
      'POST /auth/logout': (204, null),
    });
    api = AuthApi(Dio()..httpClientAdapter = http);
  });

  test(
    'login sends credentials without auth and parses the response',
    () async {
      final res = await api.login('a@b.co', 'pw');
      expect(res.accessToken, 't');
      final req = http.requests.single;
      expect(req.data, {'email': 'a@b.co', 'password': 'pw'});
      expect(req.extra[AuthInterceptor.skipAuth], isTrue);
    },
  );

  test('refresh skips auth', () async {
    expect((await api.refresh('r')).accessToken, 't2');
    expect(http.requests.single.extra[AuthInterceptor.skipAuth], isTrue);
  });

  test('me parses the user', () async {
    expect((await api.me()).email, 'a@b.co');
  });

  test('logout never reports 401', () async {
    await api.logout();
    expect(
      http.requests.single.extra[AuthInterceptor.ignoreUnauthorized],
      isTrue,
    );
  });
}

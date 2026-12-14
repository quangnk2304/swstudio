import 'package:auth/src/data/datasources/fake_auth_remote_data_source.dart';
import 'package:core_network/core_network.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  test('signed-in user survives a restart, logout ends it', () async {
    final store = InMemoryKeyValueStore();
    await FakeAuthRemoteDataSource(store).login('qa@x.dev', 'password');
    final restarted = FakeAuthRemoteDataSource(store);
    expect((await restarted.me()).email, 'qa@x.dev');
    await restarted.logout();
    await expectLater(restarted.me(), throwsA(isA<DioException>()));
  });

  test('wrong password is a 401', () async {
    final fake = FakeAuthRemoteDataSource(InMemoryKeyValueStore());
    await expectLater(
      fake.login('qa@x.dev', 'nope'),
      throwsA(
        isA<DioException>().having(
          (e) => e.response?.statusCode,
          'status',
          401,
        ),
      ),
    );
  });
}

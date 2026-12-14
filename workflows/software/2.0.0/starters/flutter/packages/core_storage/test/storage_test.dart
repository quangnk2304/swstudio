import 'package:core_storage/core_storage.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences_platform_interface/in_memory_shared_preferences_async.dart';
import 'package:shared_preferences_platform_interface/shared_preferences_async_platform_interface.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('SharedPrefsKeyValueStore round trip', () async {
    SharedPreferencesAsyncPlatform.instance =
        InMemorySharedPreferencesAsync.empty();
    final store = SharedPrefsKeyValueStore();
    expect(await store.getString('k'), isNull);
    await store.setString('k', 'v');
    expect(await store.getString('k'), 'v');
    await store.remove('k');
    expect(await store.getString('k'), isNull);
  });

  test('SecureStoreImpl round trip', () async {
    FlutterSecureStorage.setMockInitialValues({});
    final store = SecureStoreImpl();
    await store.write('token', 'abc');
    expect(await store.read('token'), 'abc');
    await store.delete('token');
    expect(await store.read('token'), isNull);
  });
}

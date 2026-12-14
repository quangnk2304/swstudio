import 'package:app/src/bootstrap.dart';
import 'package:app/src/startup_error_app.dart';
import 'package:core/core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:test_utils/test_utils.dart';

void main() {
  test('fresh install wipes leftover tokens once', () async {
    final store = InMemoryKeyValueStore();
    final secure = InMemorySecureStore()
      ..values[StorageKeys.accessToken] = 'old-user-token';
    await resetSecureStoreOnFreshInstall(store, secure);
    expect(secure.values, isEmpty);

    secure.values[StorageKeys.accessToken] = 'new-token';
    await resetSecureStoreOnFreshInstall(store, secure);
    expect(secure.values[StorageKeys.accessToken], 'new-token');
  });

  testWidgets('startup error screen offers retry', (tester) async {
    var retries = 0;
    await tester.pumpWidget(
      StartupErrorApp(error: StateError('bad'), onRetry: () => retries++),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('could not start'), findsOneWidget);
    await tester.tap(find.byType(OutlinedButton));
    expect(retries, 1);
  });
}

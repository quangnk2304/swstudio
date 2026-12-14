import 'package:test/test.dart';

import '../tool/set_namespace.dart';

void main() {
  test('validates namespaces', () {
    expect(isValidNamespace('com.acme.shop'), isTrue);
    expect(isValidNamespace('Com.acme'), isFalse);
    expect(isValidNamespace('shop'), isFalse);
  });

  test('reads gradle namespace', () {
    expect(
      currentNamespace('  namespace = "com.example.app"\n'),
      'com.example.app',
    );
  });

  test('replaces only exact bundle ids, keeping suffixes', () {
    const pbx = '''
PRODUCT_BUNDLE_IDENTIFIER = com.example.app;
PRODUCT_BUNDLE_IDENTIFIER = com.example.app.RunnerTests;
PRODUCT_BUNDLE_IDENTIFIER = com.example.application;
''';
    expect(replaceBundleIds(pbx, 'com.example.app', 'com.acme.shop'), '''
PRODUCT_BUNDLE_IDENTIFIER = com.acme.shop;
PRODUCT_BUNDLE_IDENTIFIER = com.acme.shop.RunnerTests;
PRODUCT_BUNDLE_IDENTIFIER = com.example.application;
''');
  });
}

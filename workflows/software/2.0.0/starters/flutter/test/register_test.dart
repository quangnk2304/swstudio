import 'package:test/test.dart';

import '../tool/src/register.dart';

void main() {
  test('casing helpers', () {
    expect(pascal('example_crud'), 'ExampleCrud');
    expect(sentence('example_crud'), 'Example crud');
  });

  test('addPubspecDependency inserts sorted and is idempotent', () {
    const pubspec = '''
name: app
dependencies:
  auth:
    path: ../../features/auth
  flutter:
    sdk: flutter

dev_dependencies:
  x: any
''';
    final once = addPubspecDependency(pubspec, 'catalog');
    expect(
      once.indexOf('  catalog:'),
      allOf(
        greaterThan(once.indexOf('  auth:')),
        lessThan(once.indexOf('  flutter:')),
      ),
    );
    expect(once, contains('    path: ../../features/catalog'));
    expect(addPubspecDependency(once, 'catalog'), once);
  });

  test('addModule imports and lists the module once', () {
    const src = '''
import 'package:auth/auth.dart';
import 'package:feature_kit/feature_kit.dart';

final List<FeatureModule> featureModules = [
  AuthModule(),
];
''';
    final once = addModule(src, 'catalog');
    expect(once, contains("import 'package:catalog/catalog.dart';"));
    expect(once, contains('  CatalogModule(),\n  AuthModule(),\n];'));
    expect(addModule(once, 'catalog'), once);
  });

  test('addDevMockFlag handles inline and block flags', () {
    const inline = 'flavors:\n  dev:\n    flags: {}\n  prod:\n    flags: {}\n';
    expect(
      addDevMockFlag(inline, 'catalog'),
      'flavors:\n  dev:\n    flags:\n      catalog.mock_api: true\n'
      '  prod:\n    flags: {}\n',
    );
    const block = 'flavors:\n  dev:\n    flags:\n      auth.mock_api: true\n';
    expect(
      addDevMockFlag(block, 'catalog'),
      contains('catalog.mock_api: true'),
    );
  });

  group('remove is the inverse of add', () {
    test('pubspec', () {
      const pubspec =
          'dependencies:\n  auth:\n    path: x\n  flutter:\n'
          '    sdk: flutter\n';
      final added = addPubspecDependency(pubspec, 'catalog');
      expect(removePubspecDependency(added, 'catalog'), pubspec);
    });

    test('module', () {
      const src =
          "import 'package:auth/auth.dart';\n\nfinal m = [\n"
          '  AuthModule(),\n];\n';
      expect(removeModule(addModule(src, 'catalog'), 'catalog'), src);
    });

    test('flags of every flavor', () {
      const yaml =
          'flavors:\n  dev:\n    flags:\n      shop.mock_api: true\n'
          '      auth.mock_api: true\n  prod:\n    flags:\n'
          '      shop.enabled: false\n';
      expect(
        removeFlags(yaml, 'shop'),
        'flavors:\n  dev:\n    flags:\n      auth.mock_api: true\n'
        '  prod:\n    flags:\n',
      );
    });

    test('arb keys and metadata', () {
      expect(
        removeArbKeys({
          '@@locale': 'en',
          'shop_title': 'Shop',
          '@shop_title': {'description': 'x'},
          'shopping_cart': 'Cart',
        }, 'shop'),
        {'@@locale': 'en', 'shopping_cart': 'Cart'},
      );
    });
  });

  test('new modules go before Settings and Auth', () {
    const src = '''
import 'package:auth/auth.dart';
import 'package:home/home.dart';

final m = [
  HomeModule(),
  SettingsModule(),
  AuthModule(),
];
''';
    expect(
      addModule(src, 'catalog'),
      contains('  HomeModule(),\n  CatalogModule(),\n  SettingsModule(),'),
    );
  });

  test('featureNameError rejects bad, reserved and taken names', () {
    expect(featureNameError('catalog', {}), isNull);
    expect(featureNameError('book_library', {}), isNull);
    expect(featureNameError('Catalog', {}), contains('lowercase'));
    expect(featureNameError('library', {}), contains('reserved'));
    expect(featureNameError('dio', {'dio'}), contains('already'));
  });

  test('parseArgs keeps option values out of positionals', () {
    final r = parseArgs([
      'catalog',
      '--title',
      'Catalog',
      '--title-vi',
      'Danh mục',
    ]);
    expect(r.positional, ['catalog']);
    expect(r.options, {'title': 'Catalog', 'title-vi': 'Danh mục'});
  });
}

import 'dart:convert';

import 'package:test/test.dart';

import '../tool/src/flavors.dart';

const _yaml = '''
flavors:
  dev:
    appName: My "DEV"
    applicationId: com.acme.app.dev
    bundleId: com.acme.app.dev
    apiBaseUrl: https://dev.acme.com
    remoteFlags: {provider: json, url: https://cdn.acme.com/f.json}
    flags: {auth.enabled: false}
  prod:
    appName: My App
    applicationId: com.acme.app
    bundleId: com.acme.app
    apiBaseUrl: https://acme.com
''';

void main() {
  test('parses flavors with defaults', () {
    final flavors = parseFlavors(_yaml);
    expect(flavors.map((f) => f.name), ['dev', 'prod']);
    expect(flavors.last.remoteProvider, 'none');
    expect(flavors.first.flags, {'auth.enabled': false});
  });

  test('dart defines match AppConfig keys and encode FLAGS', () {
    final json =
        jsonDecode(renderDartDefines(parseFlavors(_yaml).first)) as Map;
    expect(json['FLAVOR'], 'dev');
    expect(json['REMOTE_FLAG_PROVIDER'], 'json');
    expect(jsonDecode(json['FLAGS'] as String), {'auth.enabled': false});
  });

  test('rejects invalid input with the flavor name', () {
    expect(
      () => parseFlavors(_yaml.replaceFirst('com.acme.app.dev', 'bad id')),
      throwsA(
        isA<FormatException>().having((e) => e.message, 'm', contains('dev')),
      ),
    );
    expect(
      () => parseFlavors(_yaml.replaceFirst('provider: json', 'provider: x')),
      throwsFormatException,
    );
    expect(
      () => parseFlavors(
        _yaml.replaceFirst(', url: https://cdn.acme.com/f.json', ''),
      ),
      throwsFormatException,
    );
  });

  test('gradle block is inserted once and replaced on rerun', () {
    const gradle = 'plugins {}\n\nandroid {\n    namespace = "x"\n}\n';
    final flavors = parseFlavors(_yaml);
    final once = upsertGradleBlock(gradle, renderGradleFlavors(flavors));
    expect(once, contains(r'manifestPlaceholders["appName"] = "My \"DEV\""'));
    final twice = upsertGradleBlock(
      once,
      renderGradleFlavors(flavors.take(1).toList()),
    );
    expect(beginMarker.allMatches(twice), hasLength(1));
    expect(twice, isNot(contains('create("prod")')));
    expect(twice, contains('namespace = "x"'));
  });

  test('xcconfig carries bundle id and display name', () {
    final x = renderXcconfig(parseFlavors(_yaml).last);
    expect(x, contains('PRODUCT_BUNDLE_IDENTIFIER = com.acme.app'));
    expect(x, contains('APP_DISPLAY_NAME = My App'));
  });
}

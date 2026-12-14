import 'dart:io';

/// Changes the native namespace the flavors build on:
/// `dart run tool/set_namespace.dart com.acme.shop`
///
/// Updates the Android namespace and MainActivity package, and the base
/// iOS bundle ids in the Xcode project (flavor ids live in flavors.yaml).
void main(List<String> args) {
  if (args.length != 1 || !isValidNamespace(args.single)) {
    stderr.writeln('usage: dart run tool/set_namespace.dart com.acme.shop');
    exit(64);
  }
  final next = args.single;
  const app = 'apps/app';
  final gradle = File('$app/android/app/build.gradle.kts');
  final current = currentNamespace(gradle.readAsStringSync());
  if (current == next) {
    stdout.writeln('Namespace already $next');
    return;
  }

  gradle.writeAsStringSync(
    gradle.readAsStringSync().replaceFirst(
      'namespace = "$current"',
      'namespace = "$next"',
    ),
  );

  const kotlin = '$app/android/app/src/main/kotlin';
  final from = File('$kotlin/${current.replaceAll('.', '/')}/MainActivity.kt');
  File('$kotlin/${next.replaceAll('.', '/')}/MainActivity.kt')
    ..parent.createSync(recursive: true)
    ..writeAsStringSync(
      from.readAsStringSync().replaceFirst('package $current', 'package $next'),
    );
  from.deleteSync();
  _deleteEmptyParents(from.parent, Directory(kotlin));

  final pbxproj = File('$app/ios/Runner.xcodeproj/project.pbxproj');
  pbxproj.writeAsStringSync(
    replaceBundleIds(pbxproj.readAsStringSync(), current, next),
  );
  stdout.writeln('Namespace $current -> $next');
}

bool isValidNamespace(String s) =>
    RegExp(r'^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$').hasMatch(s);

String currentNamespace(String gradle) {
  final m = RegExp('namespace = "([^"]+)"').firstMatch(gradle);
  if (m == null) throw const FormatException('namespace not found in gradle');
  return m.group(1)!;
}

/// Only exact `PRODUCT_BUNDLE_IDENTIFIER = <current>[.suffix];` values.
String replaceBundleIds(String pbxproj, String current, String next) =>
    pbxproj.replaceAllMapped(
      RegExp(
        'PRODUCT_BUNDLE_IDENTIFIER = ${RegExp.escape(current)}'
        r'(\.[A-Za-z]+)?;',
      ),
      (m) => 'PRODUCT_BUNDLE_IDENTIFIER = $next${m.group(1) ?? ''};',
    );

void _deleteEmptyParents(Directory dir, Directory stop) {
  var d = dir;
  while (d.path != stop.path && d.listSync().isEmpty) {
    d.deleteSync();
    d = d.parent;
  }
}

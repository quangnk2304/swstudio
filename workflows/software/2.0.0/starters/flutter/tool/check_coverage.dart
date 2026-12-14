import 'dart:io';

import 'src/coverage.dart';

/// `melos run coverage` (after tests): fails when a feature's domain,
/// data or bloc line coverage is below [minimum]%.
const minimum = 80.0;

void main() {
  final features = Directory('features');
  if (!features.existsSync()) return;
  var failed = false;
  for (final dir in features.listSync().whereType<Directory>()) {
    final name = dir.uri.pathSegments.where((s) => s.isNotEmpty).last;
    final lcov = File('${dir.path}/coverage/lcov.info');
    if (!lcov.existsSync()) {
      stderr.writeln('$name: no coverage/lcov.info. Run melos run test first.');
      failed = true;
      continue;
    }
    final c = countedCoverage(lcov.readAsStringSync());
    final p = percent(c);
    final ok = p >= minimum;
    (ok ? stdout : stderr).writeln(
      '$name: ${p.toStringAsFixed(1)}% (${c.hit}/${c.found}) '
      '${ok ? 'ok' : 'below $minimum%'}',
    );
    failed |= !ok;
  }
  if (failed) exitCode = 1;
}

import 'dart:io';

import 'src/architecture_rules.dart';

/// Run from the workspace root: `dart run tool/check_architecture.dart`.
void main() {
  final featuresDir = Directory('features');
  if (!featuresDir.existsSync()) {
    stdout.writeln('No features/ directory, nothing to check.');
    return;
  }
  final features = featuresDir
      .listSync()
      .whereType<Directory>()
      .map((d) => d.uri.pathSegments.where((s) => s.isNotEmpty).last)
      .toSet();

  final files = <String>{};
  for (final root in ['features', 'apps']) {
    final dir = Directory(root);
    if (!dir.existsSync()) continue;
    for (final f in dir.listSync(recursive: true).whereType<File>()) {
      final path = f.path.replaceAll(r'\', '/');
      if (path.endsWith('.dart') && !path.contains('/.dart_tool/')) {
        files.add(path);
      }
    }
  }

  final violations = [
    for (final path in files)
      ...checkFile(path, File(path).readAsStringSync(), features),
    ...missingTests(files),
  ];
  if (violations.isEmpty) {
    stdout.writeln('Architecture OK (${files.length} files).');
    return;
  }
  violations.forEach(stderr.writeln);
  stderr.writeln('\n${violations.length} architecture violation(s).');
  exitCode = 1;
}

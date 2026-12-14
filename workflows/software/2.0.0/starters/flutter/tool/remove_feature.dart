import 'dart:convert';
import 'dart:io';

import 'src/register.dart';

/// Removes a feature and its wiring:
/// `dart run tool/remove_feature.dart <name>`
///
/// Deletes `features/<name>`, its app dependency and module, its local
/// flags and its `<name>_*` strings, then syncs l10n and flavors.
/// Review tests that used the feature (integration test) afterwards.
void main(List<String> args) {
  if (args.length != 1) {
    stderr.writeln('usage: dart run tool/remove_feature.dart <name>');
    exit(64);
  }
  final name = args.single;
  final dir = Directory('features/$name');
  if (!dir.existsSync()) {
    stderr.writeln('features/$name not found.');
    exit(1);
  }
  dir.deleteSync(recursive: true);

  _edit('apps/app/pubspec.yaml', (s) => removePubspecDependency(s, name));
  _edit('apps/app/lib/features.dart', (s) => removeModule(s, name));
  _edit('config/flavors.yaml', (s) => removeFlags(s, name));
  for (final locale in ['en', 'vi']) {
    final path = 'packages/l10n/lib/arb/app_$locale.arb';
    if (!File(path).existsSync()) continue;
    _edit(path, (s) {
      final arb = (jsonDecode(s) as Map).cast<String, Object?>();
      const encoder = JsonEncoder.withIndent('  ');
      return '${encoder.convert(removeArbKeys(arb, name))}\n';
    });
  }

  _run('dart', ['pub', 'get'], '.');
  _run('flutter', ['gen-l10n'], 'packages/l10n');
  _run('dart', ['run', 'tool/sync_flavors.dart'], '.');
  stdout.writeln(
    'Removed $name. Check grep -rn "$name" for leftovers, '
    'update the integration test, then run melos run verify.',
  );
}

void _edit(String path, String Function(String) change) {
  final file = File(path);
  file.writeAsStringSync(change(file.readAsStringSync()));
}

void _run(String exe, List<String> args, String dir) {
  final r = Process.runSync(exe, args, workingDirectory: dir);
  if (r.exitCode != 0) {
    stderr
      ..writeln('$exe ${args.join(' ')} failed in $dir')
      ..write(r.stdout)
      ..write(r.stderr);
    exit(r.exitCode);
  }
}

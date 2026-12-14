import 'dart:convert';
import 'dart:io';

import 'src/register.dart';

/// Wires a generated feature into the app:
/// `dart run tool/register_feature.dart <name>`
///
/// Adds the app dependency, the module, a `<name>_title` string and the
/// dev `mock_api` flag, then runs codegen and syncs flavors. Idempotent.
void main(List<String> args) {
  final (:positional, :options) = parseArgs(args);
  String? option(String key) => options[key];

  if (positional.length != 1) {
    stderr.writeln(
      'usage: dart run tool/register_feature.dart <name> '
      '[--title "Library"] [--title-vi "Thư viện"]',
    );
    exit(64);
  }
  final name = positional.single;
  // Validate before touching any file so a bad name never half-wires the app.
  final error = featureNameError(name, _takenNames(except: name));
  if (error != null) {
    stderr.writeln(error);
    exit(65);
  }
  if (!File('features/$name/pubspec.yaml').existsSync()) {
    stderr.writeln('features/$name not found. Run mason make feature first.');
    exit(1);
  }
  final titles = {
    'en': option('title') ?? sentence(name),
    'vi': option('title-vi') ?? option('title') ?? sentence(name),
  };

  _edit('apps/app/pubspec.yaml', (s) => addPubspecDependency(s, name));
  _edit('apps/app/lib/features.dart', (s) => addModule(s, name));
  _edit('config/flavors.yaml', (s) => addDevMockFlag(s, name));
  for (final locale in ['en', 'vi']) {
    _edit('packages/l10n/lib/arb/app_$locale.arb', (s) {
      final arb = (jsonDecode(s) as Map).cast<String, Object?>()
        ..putIfAbsent('${name}_title', () => titles[locale]!);
      if (locale == 'en') {
        arb.putIfAbsent(
          '@${name}_title',
          () => {'description': 'Title and nav label of the $name feature'},
        );
      }
      return '${const JsonEncoder.withIndent('  ').convert(arb)}\n';
    });
  }

  _run('flutter', ['gen-l10n'], 'packages/l10n');
  _run('dart', ['run', 'build_runner', 'build', '-d'], 'features/$name');
  _run('dart', ['run', 'tool/sync_flavors.dart'], '.');
  _run('dart', ['fix', '--apply', 'features/$name'], '.');
  _run('dart', ['format', 'features/$name', 'apps/app/lib'], '.');
  stdout.writeln(
    [
      'Registered $name.',
      if (option('title-vi') == null) 'Translate ${name}_title in app_vi.arb.',
      'Resolve every TODO(template) in features/$name,',
      'then run tool/verify_changed.sh.',
    ].join(' '),
  );
}

/// Workspace packages plus every package in pubspec.lock.
Set<String> _takenNames({required String except}) {
  final names = <String>{
    for (final root in ['packages', 'features', 'apps'])
      if (Directory(root).existsSync())
        for (final d in Directory(root).listSync().whereType<Directory>())
          d.uri.pathSegments.where((s) => s.isNotEmpty).last,
  };
  final lock = File('pubspec.lock');
  if (lock.existsSync()) {
    names.addAll(
      RegExp(
        r'^  ([a-z0-9_]+):$',
        multiLine: true,
      ).allMatches(lock.readAsStringSync()).map((m) => m.group(1)!),
    );
  }
  return names..remove(except);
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

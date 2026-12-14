/// Pure text edits for `tool/register_feature.dart`.
library;

String pascal(String snake) => snake
    .split('_')
    .where((p) => p.isNotEmpty)
    .map((p) => p[0].toUpperCase() + p.substring(1))
    .join();

String sentence(String snake) {
  final words = snake.split('_').where((p) => p.isNotEmpty).join(' ');
  return words.isEmpty ? words : words[0].toUpperCase() + words.substring(1);
}

/// Adds a path dependency to the app pubspec, keeping entries sorted.
String addPubspecDependency(String pubspec, String name) {
  if (RegExp('^  $name:', multiLine: true).hasMatch(pubspec)) return pubspec;
  final lines = pubspec.split('\n');
  final start = lines.indexOf('dependencies:');
  if (start < 0) throw const FormatException('pubspec: no dependencies');
  var end = start + 1;
  while (end < lines.length && lines[end].startsWith('  ')) {
    end++;
  }
  final entries = <List<String>>[];
  for (final line in lines.sublist(start + 1, end)) {
    if (line.startsWith('    ')) {
      entries.last.add(line);
    } else {
      entries.add([line]);
    }
  }
  entries
    ..add(['  $name:', '    path: ../../features/$name'])
    ..sort((a, b) => a.first.compareTo(b.first));
  return [
    ...lines.sublist(0, start + 1),
    for (final e in entries) ...e,
    ...lines.sublist(end),
  ].join('\n');
}

/// Imports the feature and appends its module to `featureModules`.
/// Assumes the imports form one contiguous block.
String addModule(String featuresDart, String name) {
  final import = "import 'package:$name/$name.dart';";
  if (featuresDart.contains(import)) return featuresDart;
  final lines = featuresDart.split('\n');
  final first = lines.indexWhere((l) => l.startsWith('import '));
  final last = lines.lastIndexWhere((l) => l.startsWith('import '));
  if (first < 0) throw const FormatException('features.dart: no imports');
  final imports = [...lines.sublist(first, last + 1), import]..sort();
  final out = [
    ...lines.sublist(0, first),
    ...imports,
    ...lines.sublist(last + 1),
  ].join('\n');
  // New features go before the trailing Settings/Account entries so the
  // home menu lists product features first. Reorder by hand if needed.
  final tail = RegExp(
    r'^  (SettingsModule|AuthModule)\(\),$',
    multiLine: true,
  ).firstMatch(out);
  final at = tail?.start ?? out.lastIndexOf('];');
  if (at < 0) throw const FormatException('features.dart: no list end');
  return out.replaceRange(at, at, '  ${pascal(name)}Module(),\n');
}

const _dartReserved = {
  'abstract',
  'as',
  'assert',
  'async',
  'await',
  'base',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'covariant',
  'default',
  'deferred',
  'do',
  'dynamic',
  'else',
  'enum',
  'export',
  'extends',
  'extension',
  'external',
  'factory',
  'false',
  'final',
  'finally',
  'for',
  'function',
  'get',
  'hide',
  'if',
  'implements',
  'import',
  'in',
  'interface',
  'is',
  'late',
  'library',
  'mixin',
  'new',
  'null',
  'of',
  'on',
  'operator',
  'part',
  'required',
  'rethrow',
  'return',
  'sealed',
  'set',
  'show',
  'static',
  'super',
  'switch',
  'sync',
  'this',
  'throw',
  'true',
  'try',
  'type',
  'typedef',
  'var',
  'void',
  'when',
  'while',
  'with',
  'yield',
};

/// Null when [name] can be a feature package, else the reason it cannot.
/// [taken] holds workspace and dependency package names.
String? featureNameError(String name, Set<String> taken) {
  if (!RegExp(r'^[a-z][a-z0-9_]*$').hasMatch(name)) {
    return '"$name" must be lowercase letters, digits and _ (e.g. catalog)';
  }
  if (_dartReserved.contains(name)) {
    return '"$name" is a Dart reserved word. Use e.g. book_$name';
  }
  if (taken.contains(name)) {
    return '"$name" is already a package in this workspace or its '
        'dependencies. Pick another name';
  }
  return null;
}

/// Turns on `<name>.mock_api` in the dev flavor's local flags.
String addDevMockFlag(String flavorsYaml, String name) {
  final key = '      $name.mock_api: true';
  if (flavorsYaml.contains(key)) return flavorsYaml;
  final lines = flavorsYaml.split('\n');
  final dev = lines.indexOf('  dev:');
  if (dev < 0) throw const FormatException('flavors.yaml: no dev flavor');
  for (var i = dev + 1; i < lines.length; i++) {
    final line = lines[i];
    if (RegExp(r'^  \S').hasMatch(line)) break;
    if (line.startsWith('    flags:')) {
      lines[i] = line.replaceFirst(RegExp(r'\s*\{\s*\}'), '');
      lines.insert(i + 1, key);
      return lines.join('\n');
    }
  }
  throw const FormatException('flavors.yaml: dev has no flags');
}

/// Inverse of [addPubspecDependency].
String removePubspecDependency(String pubspec, String name) =>
    pubspec.replaceAll(RegExp('^  $name:\n(    .*\n)*', multiLine: true), '');

/// Inverse of [addModule].
String removeModule(String featuresDart, String name) => featuresDart
    .replaceAll("import 'package:$name/$name.dart';\n", '')
    .replaceAll(
      RegExp('^  ${pascal(name)}Module\\(\\),\n', multiLine: true),
      '',
    );

/// Drops every `<name>.*` local flag from all flavors.
String removeFlags(String flavorsYaml, String name) => flavorsYaml.replaceAll(
  RegExp('^      ${RegExp.escape(name)}\\.[^\n]*\n', multiLine: true),
  '',
);

/// Drops `<name>_*` strings and their `@` metadata from an ARB map.
Map<String, Object?> removeArbKeys(Map<String, Object?> arb, String name) => {
  for (final e in arb.entries)
    if (!e.key.replaceFirst('@', '').startsWith('${name}_')) e.key: e.value,
};

/// Splits `name --key value` style arguments. Every `--key` takes the next
/// argument as its value.
({List<String> positional, Map<String, String> options}) parseArgs(
  List<String> args,
) {
  final positional = <String>[];
  final options = <String, String>{};
  for (var i = 0; i < args.length; i++) {
    final arg = args[i];
    if (arg.startsWith('--') && i + 1 < args.length) {
      options[arg.substring(2)] = args[++i];
    } else {
      positional.add(arg);
    }
  }
  return (positional: positional, options: options);
}

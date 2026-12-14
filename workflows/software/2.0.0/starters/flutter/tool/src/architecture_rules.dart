/// Layer and module rules for `features/*`. Paths are workspace-relative
/// with `/` separators. Imports are package imports
/// (`always_use_package_imports` is on), so rules match `package:` URIs.
library;

final _importRe = RegExp(
  r'''^\s*(?:import|export)\s+['"]([^'"]+)['"]''',
  multiLine: true,
);

final _featureFileRe = RegExp('^features/([^/]+)/lib/src/([^/]+)/');

final _cubitRe = RegExp(r'\bextends\s+Cubit\s*<');

/// Packages the domain layer must not know about.
const _domainForbidden = [
  'package:flutter/',
  'package:flutter_bloc/',
  'package:dio/',
  'package:core_network/',
  'package:core_storage/',
];

/// Folders whose files must each have a matching `_test.dart`.
const testedDirs = [
  'lib/src/domain/usecases/',
  'lib/src/data/repositories/',
  'lib/src/presentation/bloc/',
];

/// Returns human-readable violations for one Dart file.
List<String> checkFile(String path, String content, Set<String> features) {
  final violations = <String>[];
  final match = _featureFileRe.firstMatch(path);
  final owner = path.startsWith('features/') ? path.split('/')[1] : null;
  final layer = match?.group(2);

  for (final m in _importRe.allMatches(content)) {
    final uri = m.group(1)!;
    if (!uri.startsWith('package:')) continue;
    final pkg = uri.substring('package:'.length).split('/').first;

    if (features.contains(pkg) && pkg != owner && uri.contains('/src/')) {
      violations.add(
        '$path: imports $uri. Use the public API package:$pkg/$pkg.dart',
      );
    }
    if (layer == 'domain') {
      if (_domainForbidden.any(uri.startsWith)) {
        violations.add('$path: domain must stay pure Dart, imports $uri');
      }
      if (uri.contains('/src/data/') || uri.contains('/src/presentation/')) {
        violations.add('$path: domain imports outer layer $uri');
      }
    }
    if (layer == 'presentation' && uri.contains('/src/data/')) {
      violations.add(
        '$path: presentation imports data layer $uri. '
        'Go through a use case',
      );
    }
  }
  if (path.startsWith('features/') && content.contains('TODO(template)')) {
    violations.add(
      '$path: unresolved TODO(template) from a brick. Finish it and '
      'delete the comment',
    );
  }
  if (_cubitRe.hasMatch(content)) {
    violations.add(
      '$path: extends Cubit. Template rule: use Bloc with freezed events',
    );
  }
  return violations;
}

/// Source files in [testedDirs] without a mirrored test file.
List<String> missingTests(Set<String> paths) {
  final missing = <String>[];
  for (final path in paths) {
    final m = RegExp(r'^(features/[^/]+)/(lib/src/.+)\.dart$').firstMatch(path);
    if (m == null) continue;
    final rel = m.group(2)!;
    if (!testedDirs.any(rel.startsWith)) continue;
    if (RegExp(r'\.(g|freezed|config)$|_(state|event)$').hasMatch(rel)) {
      continue;
    }
    final test =
        '${m.group(1)}/test/${rel.substring('lib/src/'.length)}'
        '_test.dart';
    if (!paths.contains(test)) missing.add('$path: missing test $test');
  }
  return missing;
}

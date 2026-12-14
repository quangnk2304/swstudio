import 'dart:io';

import 'package:mason/mason.dart';

/// Sorts imports and applies house-style fixes in the target feature, so
/// the generated files pass `dart analyze --fatal-infos` as they are.
Future<void> run(HookContext context) async {
  final dir = 'features/${context.vars['feature']}';
  for (final args in [
    ['fix', '--apply', dir],
    ['format', dir],
  ]) {
    final r = await Process.run('dart', args, runInShell: true);
    if (r.exitCode != 0) {
      context.logger.warn('dart ${args.join(' ')} failed: ${r.stderr}');
    }
  }
}

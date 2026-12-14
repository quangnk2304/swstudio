import 'package:mason/mason.dart';

// Keep in sync with featureNameError in tool/src/register.dart.
const _reserved = {
  'abstract', 'as', 'assert', 'async', 'await', 'base', 'break', 'case',
  'catch', 'class', 'const', 'continue', 'covariant', 'default', 'deferred',
  'do', 'dynamic', 'else', 'enum', 'export', 'extends', 'extension',
  'external', 'factory', 'false', 'final', 'finally', 'for', 'function',
  'get', 'hide', 'if', 'implements', 'import', 'in', 'interface', 'is',
  'late', 'library', 'mixin', 'new', 'null', 'of', 'on', 'operator', 'part',
  'required', 'rethrow', 'return', 'sealed', 'set', 'show', 'static',
  'super', 'switch', 'sync', 'this', 'throw', 'true', 'try', 'type',
  'typedef', 'var', 'void', 'when', 'while', 'with', 'yield',
};

/// Stops generation before any file is written when the input cannot
/// become a valid package.
void run(HookContext context) {
  final name = '${context.vars['name']}';
  final entity = '${context.vars['entity']}';
  String? error;
  for (final (label, value) in [('name', name), ('entity', entity)]) {
    if (!RegExp(r'^[a-z][a-z0-9_]*$').hasMatch(value)) {
      error ??= '$label "$value" must be snake_case (e.g. book_library)';
    } else if (_reserved.contains(value)) {
      error ??= '$label "$value" is a Dart reserved word. Use e.g. book_$value';
    }
  }
  if (context.vars['list'] != true && context.vars['detail'] != true) {
    error ??= 'Pick at least one of --list true / --detail true';
  }
  if (error != null) {
    context.logger.err(error);
    throw Exception(error);
  }
}

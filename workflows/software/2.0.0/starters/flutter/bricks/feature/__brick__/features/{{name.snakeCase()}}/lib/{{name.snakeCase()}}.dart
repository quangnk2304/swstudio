/// {{name.sentenceCase()}} feature. Only the module, routes and flags are public; other
/// features link to it through {{name.pascalCase()}}Routes.
library;

export 'src/{{name.snakeCase()}}_module.dart'
    show {{name.pascalCase()}}Module, {{name.pascalCase()}}Routes, {{name.camelCase()}}Enabled, {{name.camelCase()}}MockApi;

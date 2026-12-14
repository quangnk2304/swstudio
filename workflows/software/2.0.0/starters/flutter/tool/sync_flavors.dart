import 'dart:io';

import 'src/flavors.dart';

/// `melos run flavors`: regenerates every env-specific file from
/// `config/flavors.yaml`. Safe to run repeatedly.
void main() {
  const appDir = 'apps/app';
  final flavors = parseFlavors(File('config/flavors.yaml').readAsStringSync());

  final configDir = Directory('config');
  for (final old in configDir.listSync().whereType<File>()) {
    if (old.path.endsWith('.json')) old.deleteSync();
  }
  for (final f in flavors) {
    _write('config/${f.name}.json', renderDartDefines(f));
  }

  final gradle = File('$appDir/android/app/build.gradle.kts');
  _write(
    gradle.path,
    upsertGradleBlock(gradle.readAsStringSync(), renderGradleFlavors(flavors)),
  );

  final flavorDir = Directory('$appDir/ios/Flutter/Flavors');
  if (flavorDir.existsSync()) flavorDir.deleteSync(recursive: true);
  for (final f in flavors) {
    _write('${flavorDir.path}/${f.name}.xcconfig', renderXcconfig(f));
    for (final base in ['Debug', 'Release', 'Profile']) {
      _write(
        '$appDir/ios/Flutter/$base-${f.name}.xcconfig',
        renderXcconfigWrapper(base, f.name),
      );
    }
  }
  _ensureXcodeConfigs(appDir, flavors.map((f) => f.name).toList());

  _write('.vscode/launch.json', renderLaunchJson(flavors, appDir));
  stdout.writeln(
    'Synced ${flavors.length} flavors: '
    '${flavors.map((f) => f.name).join(', ')}',
  );
}

void _write(String path, String content) {
  File(path)
    ..createSync(recursive: true)
    ..writeAsStringSync(content);
}

/// Build configurations and schemes only change when the flavor list does,
/// so the Ruby step is skipped when the project already matches.
void _ensureXcodeConfigs(String appDir, List<String> flavors) {
  final pbxproj = File('$appDir/ios/Runner.xcodeproj/project.pbxproj');
  final text = pbxproj.readAsStringSync();
  final schemes = Directory(
    '$appDir/ios/Runner.xcodeproj/xcshareddata/xcschemes',
  );
  final upToDate = flavors.every(
    (f) =>
        text.contains('name = "Debug-$f"') &&
        File('${schemes.path}/$f.xcscheme').existsSync(),
  );
  if (upToDate) return;
  final result = Process.runSync('ruby', [
    'tool/ios/setup_flavors.rb',
    '$appDir/ios/Runner.xcodeproj',
    ...flavors,
  ]);
  stdout.write(result.stdout);
  if (result.exitCode != 0) {
    stderr.write(result.stderr);
    throw ProcessException(
      'ruby',
      ['tool/ios/setup_flavors.rb'],
      'Xcode flavor setup failed',
      result.exitCode,
    );
  }
}

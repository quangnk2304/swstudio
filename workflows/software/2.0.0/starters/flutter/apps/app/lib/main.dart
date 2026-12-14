import 'package:app/features.dart';
import 'package:app/src/app.dart';
import 'package:app/src/bootstrap.dart';
import 'package:app/src/startup_error_app.dart';
import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/widgets.dart';

/// Run with a flavor and its defines, e.g.
/// `flutter run --flavor dev --dart-define-from-file=config/dev.json`
/// (paths relative to the workspace root; VS Code configs are generated).
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final di = GetIt.instance;
  try {
    final config = AppConfig.fromEnvironment();
    setupLogging(config);
    await configureDependencies(di, config: config, modules: featureModules);
  } on Object catch (error, stack) {
    Logger('app').severe('Startup failed', error, stack);
    runApp(
      StartupErrorApp(
        error: error,
        onRetry: () async {
          await di.reset();
          await main();
        },
      ),
    );
    return;
  }
  runApp(App(di: di));
}

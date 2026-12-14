import 'dart:async';

import 'package:alchemist/alchemist.dart';
import 'package:core_ui/core_ui.dart';

/// CI goldens only: text renders as Ahem blocks, so images match on
/// macOS and Linux. Update with `flutter test --update-goldens`.
Future<void> testExecutable(FutureOr<void> Function() testMain) =>
    AlchemistConfig.runWithConfig(
      config: AlchemistConfig(
        theme: AppTheme.light(),
        platformGoldensConfig: const PlatformGoldensConfig(enabled: false),
      ),
      run: () async {
        await testMain();
      },
    );

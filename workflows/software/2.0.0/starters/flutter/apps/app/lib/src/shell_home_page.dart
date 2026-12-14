import 'package:app/src/router.dart';
import 'package:core/core.dart';
import 'package:core_ui/core_ui.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';

/// Shown at `/` until a feature module provides the home route.
class ShellHomePage extends StatelessWidget {
  const new({super.key});

  @override
  Widget build(BuildContext context) {
    final config = context.di<AppConfig>();
    final modules = context.di<FeatureRegistry>().enabled;
    return Scaffold(
      appBar: AppBar(title: Text(config.appName)),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.md),
        children: [
          Text(
            'Flavor: ${config.flavor.name}',
            style: context.textTheme.titleMedium,
          ),
          Text('API: ${config.apiBaseUrl}'),
          const SizedBox(height: AppSpacing.md),
          Text('Enabled features: ${modules.map((m) => m.name).join(', ')}'),
          if (!config.isProd) ...[
            const SizedBox(height: AppSpacing.lg),
            FilledButton.icon(
              onPressed: () => context.push(AppRoutes.debugFlags),
              icon: const Icon(Icons.flag_outlined),
              label: const Text('Feature flags'),
            ),
          ],
        ],
      ),
    );
  }
}

import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';

/// Non-prod only: environment info and local overrides for every flag.
/// Overrides persist across restarts until reset.
class DebugFlagsPage extends StatelessWidget {
  const new({super.key});

  @override
  Widget build(BuildContext context) {
    final config = context.di<AppConfig>();
    final flags = context.di<FlagService>();
    final all = context.di<FeatureRegistry>().allFlags;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Feature flags'),
        actions: [
          IconButton(
            tooltip: 'Refresh remote',
            icon: const Icon(Icons.refresh),
            onPressed: flags.refresh,
          ),
          IconButton(
            tooltip: 'Reset overrides',
            icon: const Icon(Icons.restart_alt),
            onPressed: flags.clearAllOverrides,
          ),
        ],
      ),
      body: StreamBuilder<void>(
        stream: flags.changes,
        builder: (context, _) => ListView(
          children: [
            ListTile(
              title: Text('${config.flavor.name} · ${config.appName}'),
              subtitle: Text(
                '${config.apiBaseUrl}\n'
                'remote: ${config.remoteFlagProvider.name}',
              ),
            ),
            const Divider(),
            if (all.isEmpty)
              const ListTile(title: Text('No flags declared by modules')),
            for (final flag in all) _FlagTile(flag: flag, flags: flags),
          ],
        ),
      ),
    );
  }
}

class _FlagTile extends StatelessWidget {
  const new({required this.flag, required this.flags});

  final FeatureFlag<Object> flag;
  final FlagService flags;

  @override
  Widget build(BuildContext context) {
    final overridden = flags.overrides.containsKey(flag.key);
    final subtitle = [
      if (flag.description.isNotEmpty) flag.description,
      if (overridden) 'overridden',
    ].join(' · ');
    final f = flag;
    if (f is FeatureFlag<bool>) {
      return SwitchListTile(
        title: Text(f.key),
        subtitle: subtitle.isEmpty ? null : Text(subtitle),
        value: flags.value(f),
        onChanged: (v) => flags.setOverride(f, v),
      );
    }
    // shortcut: non-bool flags are read-only here; add editors when needed.
    return ListTile(
      title: Text(f.key),
      subtitle: Text(
        '${flags.value(f)}${subtitle.isEmpty ? '' : ' · $subtitle'}',
      ),
      trailing: overridden
          ? IconButton(
              icon: const Icon(Icons.close),
              onPressed: () => flags.clearOverride(f),
            )
          : null,
    );
  }
}

import 'package:core/core.dart';
import 'package:core_ui/core_ui.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

/// No domain or data layer: it only arranges what other features offer.
class HomePage extends StatelessWidget {
  const new({super.key});

  @override
  Widget build(BuildContext context) {
    final config = context.di<AppConfig>();
    final entries = context.di<FeatureRegistry>().navEntries;
    return Scaffold(
      appBar: AppBar(title: Text(config.appName)),
      body: ListView(
        children: [
          ListTile(
            title: Text(
              context.l10n.home_menu,
              style: context.textTheme.titleSmall,
            ),
          ),
          if (entries.isEmpty) const EmptyView(),
          for (final e in entries)
            ListTile(
              key: Key('nav_${e.path}'),
              leading: Icon(e.icon),
              title: Text(e.label(context)),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => context.push(e.path),
            ),
        ],
      ),
    );
  }
}

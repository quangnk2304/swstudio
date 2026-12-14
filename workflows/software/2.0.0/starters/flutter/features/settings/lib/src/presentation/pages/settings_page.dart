import 'package:core/core.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';
import 'package:settings/src/domain/entities/app_settings.dart';
import 'package:settings/src/presentation/bloc/settings_bloc.dart';
import 'package:settings/src/presentation/bloc/settings_event.dart';
import 'package:settings/src/presentation/bloc/settings_state.dart';

class SettingsPage extends StatelessWidget {
  const new({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final bloc = context.di<SettingsBloc>();
    final isProd = context.di<AppConfig>().isProd;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.settings_title)),
      body: BlocBuilder<SettingsBloc, SettingsState>(
        bloc: bloc,
        builder: (context, state) => ListView(
          children: [
            ListTile(title: Text(l10n.settings_theme)),
            RadioGroup<ThemePreference>(
              groupValue: state.settings.theme,
              onChanged: (v) => bloc.add(SettingsEvent.themeChanged(v!)),
              child: Column(
                children: [
                  for (final (value, label) in [
                    (ThemePreference.system, l10n.settings_theme_system),
                    (ThemePreference.light, l10n.settings_theme_light),
                    (ThemePreference.dark, l10n.settings_theme_dark),
                  ])
                    RadioListTile(value: value, title: Text(label)),
                ],
              ),
            ),
            const Divider(),
            ListTile(title: Text(l10n.settings_language)),
            RadioGroup<String?>(
              groupValue: state.settings.languageCode,
              onChanged: (v) => bloc.add(SettingsEvent.languageChanged(v)),
              child: Column(
                children: [
                  RadioListTile<String?>(
                    value: null,
                    title: Text(l10n.settings_language_system),
                  ),
                  const RadioListTile<String?>(
                    value: 'en',
                    title: Text('English'),
                  ),
                  const RadioListTile<String?>(
                    value: 'vi',
                    title: Text('Tiếng Việt'),
                  ),
                ],
              ),
            ),
            if (!isProd) ...[
              const Divider(),
              ListTile(
                leading: const Icon(Icons.flag_outlined),
                title: Text(l10n.settings_feature_flags),
                onTap: () => context.push(ShellRoutes.debugFlags),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

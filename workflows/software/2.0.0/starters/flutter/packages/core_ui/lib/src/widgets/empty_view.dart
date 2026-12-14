import 'package:core_ui/src/extensions/context_x.dart';
import 'package:core_ui/src/theme/tokens.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

class EmptyView extends StatelessWidget {
  const new({super.key, this.message, this.icon = Icons.inbox_outlined});

  /// Defaults to `common_empty`.
  final String? message;
  final IconData icon;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(AppSpacing.lg),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 48, color: context.colors.outline),
          const SizedBox(height: AppSpacing.md),
          Text(
            message ?? context.l10n.common_empty,
            style: context.textTheme.bodyLarge,
            textAlign: TextAlign.center,
          ),
        ],
      ),
    ),
  );
}

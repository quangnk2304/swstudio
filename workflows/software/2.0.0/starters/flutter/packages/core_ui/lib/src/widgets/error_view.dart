import 'package:core/core.dart';
import 'package:core_ui/src/extensions/context_x.dart';
import 'package:core_ui/src/extensions/failure_x.dart';
import 'package:core_ui/src/theme/tokens.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

class ErrorView extends StatelessWidget {
  const new({required String this.message, super.key, this.onRetry})
    : failure = null;

  /// Shows the localized message for [failure].
  const new failure(Failure this.failure, {super.key, this.onRetry})
    : message = null;

  final String? message;
  final Failure? failure;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final text = message ?? failure!.localizedMessage(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.error_outline, size: 48, color: context.colors.error),
            const SizedBox(height: AppSpacing.md),
            Text(
              text,
              style: context.textTheme.bodyLarge,
              textAlign: TextAlign.center,
            ),
            if (onRetry != null) ...[
              const SizedBox(height: AppSpacing.md),
              OutlinedButton(
                onPressed: onRetry,
                child: Text(context.l10n.common_retry),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

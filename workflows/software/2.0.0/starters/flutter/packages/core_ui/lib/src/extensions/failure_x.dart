import 'package:core/core.dart';
import 'package:flutter/widgets.dart';
import 'package:l10n/l10n.dart';

extension FailureMessageX on Failure {
  /// User-facing text, always localized except a 4xx message the server
  /// wrote itself. Map [ValidationFailure.code] in the feature for
  /// specific wording; the fallback here is generic.
  String localizedMessage(BuildContext context) {
    final l10n = context.l10n;
    return switch (this) {
      NetworkFailure() => l10n.error_network,
      UnauthorizedFailure() => l10n.error_unauthorized,
      ServerFailure(:final statusCode?, :final serverMessage?)
          when statusCode >= 400 && statusCode < 500 =>
        serverMessage,
      ServerFailure(statusCode: 404) => l10n.error_not_found_data,
      ValidationFailure() => l10n.error_invalid_input,
      ServerFailure() => l10n.error_generic,
      CacheFailure() || UnknownFailure() => l10n.error_generic,
    };
  }
}

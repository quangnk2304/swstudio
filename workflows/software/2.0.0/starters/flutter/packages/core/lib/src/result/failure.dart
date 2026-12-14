/// Every expected error crossing a layer boundary is a [Failure].
///
/// Data layer maps exceptions to a subtype; presentation switches on it.
sealed class Failure {
  const new(this.message, {this.cause});

  final String message;
  final Object? cause;

  @override
  String toString() => 'Failure: $message';
}

/// No connection, timeout, DNS failure.
final class NetworkFailure extends Failure {
  const new([super.message = 'Network unavailable', Object? cause])
    : super(cause: cause);
}

/// Server answered with an error status.
final class ServerFailure extends Failure {
  const new(
    super.message, {
    required this.statusCode,
    this.serverMessage,
    super.cause,
  });

  final int? statusCode;

  /// Text the server wrote for users (`message`/`error` in the body), if
  /// any. [message] always has a log-friendly description.
  final String? serverMessage;
}

/// 401 / expired session.
final class UnauthorizedFailure extends Failure {
  const new([super.message = 'Unauthorized', Object? cause])
    : super(cause: cause);
}

/// Local storage read/write failed or data was corrupt.
final class CacheFailure extends Failure {
  const new(super.message, {super.cause});
}

/// Input rejected by domain rules. Domain code has no l10n, so
/// presentation maps [code] to a localized string; [message] is for logs.
final class ValidationFailure extends Failure {
  const new(this.code, [String? message]) : super(message ?? code);

  /// Stable id such as `title_length`, unique within the feature.
  final String code;
}

/// Anything not mapped above. Treat as a bug to classify later.
final class UnknownFailure extends Failure {
  const new(super.message, {super.cause});
}

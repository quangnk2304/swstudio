import 'package:collection/collection.dart';
import 'package:core/src/result/failure.dart';
import 'package:meta/meta.dart';

/// Return type of repositories and use cases. Never throw across layers.
@immutable
sealed class Result<T> {
  const new();

  bool get isOk => this is Ok<T>;

  T? get valueOrNull => switch (this) {
    Ok(:final value) => value,
    Err() => null,
  };

  R fold<R>(R Function(Failure failure) onErr, R Function(T value) onOk) =>
      switch (this) {
        Ok(:final value) => onOk(value),
        Err(:final failure) => onErr(failure),
      };

  Result<R> map<R>(R Function(T value) transform) => switch (this) {
    Ok(:final value) => Ok(transform(value)),
    Err(:final failure) => Err(failure),
  };

  Future<Result<R>> flatMap<R>(Future<Result<R>> Function(T value) transform) =>
      switch (this) {
        Ok(:final value) => transform(value),
        Err(:final failure) => Future.value(Err(failure)),
      };
}

final class Ok<T> extends Result<T> {
  const new(this.value);

  final T value;

  @override
  bool operator ==(Object other) =>
      other is Ok && _equality.equals(other.value, value);

  @override
  int get hashCode => _equality.hash(value);

  @override
  String toString() => 'Ok($value)';
}

final class Err<T> extends Result<T> {
  const new(this.failure);

  final Failure failure;

  @override
  bool operator ==(Object other) => other is Err && other.failure == failure;

  @override
  int get hashCode => failure.hashCode;

  @override
  String toString() => 'Err($failure)';
}

/// Deep, so `Ok([a]) == Ok([a])` holds for lists and maps.
const _equality = DeepCollectionEquality();

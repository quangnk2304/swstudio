/// The one status enum every screen state uses:
///
/// ```dart
/// @freezed
/// abstract class XState with _$XState {
///   const factory({
///     @Default(LoadStatus.initial) LoadStatus status,
///     ...data,            // items, item, form values
///     Failure? failure,   // load failure (status == failure) or the last
///   }) = _XState;         // action failure (status stays ready -> snackbar)
/// }
/// ```
enum LoadStatus { initial, loading, ready, failure }

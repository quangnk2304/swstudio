// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'settings_event.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$SettingsEvent {





@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is SettingsEvent);
}


@override
int get hashCode => runtimeType.hashCode;

@override
String toString() {
    return 'SettingsEvent()';
}


}

/// @nodoc
class $SettingsEventCopyWith<$Res>  {
$SettingsEventCopyWith(SettingsEvent _, $Res Function(SettingsEvent) __);
}


/// Adds pattern-matching-related methods to [SettingsEvent].
extension SettingsEventPatterns on SettingsEvent {
/// A variant of `map` that fallback to returning `orElse`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeMap<TResult extends Object?>({TResult Function( SettingsLoadRequested value)?  loadRequested,TResult Function( SettingsThemeChanged value)?  themeChanged,TResult Function( SettingsLanguageChanged value)?  languageChanged,required TResult orElse(),}){
final _that = this;
switch (_that) {
case SettingsLoadRequested() when loadRequested != null:
return loadRequested(_that);case SettingsThemeChanged() when themeChanged != null:
return themeChanged(_that);case SettingsLanguageChanged() when languageChanged != null:
return languageChanged(_that);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// Callbacks receives the raw object, upcasted.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case final Subclass2 value:
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult map<TResult extends Object?>({required TResult Function( SettingsLoadRequested value)  loadRequested,required TResult Function( SettingsThemeChanged value)  themeChanged,required TResult Function( SettingsLanguageChanged value)  languageChanged,}){
final _that = this;
switch (_that) {
case SettingsLoadRequested():
return loadRequested(_that);case SettingsThemeChanged():
return themeChanged(_that);case SettingsLanguageChanged():
return languageChanged(_that);}
}
/// A variant of `map` that fallback to returning `null`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>({TResult? Function( SettingsLoadRequested value)?  loadRequested,TResult? Function( SettingsThemeChanged value)?  themeChanged,TResult? Function( SettingsLanguageChanged value)?  languageChanged,}){
final _that = this;
switch (_that) {
case SettingsLoadRequested() when loadRequested != null:
return loadRequested(_that);case SettingsThemeChanged() when themeChanged != null:
return themeChanged(_that);case SettingsLanguageChanged() when languageChanged != null:
return languageChanged(_that);case _:
  return null;

}
}
/// A variant of `when` that fallback to an `orElse` callback.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>({TResult Function()?  loadRequested,TResult Function( ThemePreference theme)?  themeChanged,TResult Function( String? languageCode)?  languageChanged,required TResult orElse(),}) {final _that = this;
switch (_that) {
case SettingsLoadRequested() when loadRequested != null:
return loadRequested();case SettingsThemeChanged() when themeChanged != null:
return themeChanged(_that.theme);case SettingsLanguageChanged() when languageChanged != null:
return languageChanged(_that.languageCode);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// As opposed to `map`, this offers destructuring.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case Subclass2(:final field2):
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult when<TResult extends Object?>({required TResult Function()  loadRequested,required TResult Function( ThemePreference theme)  themeChanged,required TResult Function( String? languageCode)  languageChanged,}) {final _that = this;
switch (_that) {
case SettingsLoadRequested():
return loadRequested();case SettingsThemeChanged():
return themeChanged(_that.theme);case SettingsLanguageChanged():
return languageChanged(_that.languageCode);}
}
/// A variant of `when` that fallback to returning `null`
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>({TResult? Function()?  loadRequested,TResult? Function( ThemePreference theme)?  themeChanged,TResult? Function( String? languageCode)?  languageChanged,}) {final _that = this;
switch (_that) {
case SettingsLoadRequested() when loadRequested != null:
return loadRequested();case SettingsThemeChanged() when themeChanged != null:
return themeChanged(_that.theme);case SettingsLanguageChanged() when languageChanged != null:
return languageChanged(_that.languageCode);case _:
  return null;

}
}

}

/// @nodoc


class SettingsLoadRequested implements SettingsEvent {
  const SettingsLoadRequested();
  






@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is SettingsLoadRequested);
}


@override
int get hashCode => runtimeType.hashCode;

@override
String toString() {
    return 'SettingsEvent.loadRequested()';
}


}




/// @nodoc


class SettingsThemeChanged implements SettingsEvent {
  const SettingsThemeChanged(this.theme);
  

 final  ThemePreference theme;

/// Create a copy of SettingsEvent
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$SettingsThemeChangedCopyWith<SettingsThemeChanged> get copyWith => _$SettingsThemeChangedCopyWithImpl<SettingsThemeChanged>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is SettingsThemeChanged&&(identical(other.theme, theme) || other.theme == theme));
}


@override
int get hashCode {
    return Object.hash(runtimeType,theme);
}

@override
String toString() {
    return 'SettingsEvent.themeChanged(theme: $theme)';
}


}

/// @nodoc
abstract mixin class $SettingsThemeChangedCopyWith<$Res> implements $SettingsEventCopyWith<$Res> {
  factory $SettingsThemeChangedCopyWith(SettingsThemeChanged value, $Res Function(SettingsThemeChanged) _then) = _$SettingsThemeChangedCopyWithImpl;
@useResult
$Res call({
 ThemePreference theme
});




}
/// @nodoc
class _$SettingsThemeChangedCopyWithImpl<$Res>
    implements $SettingsThemeChangedCopyWith<$Res> {
  _$SettingsThemeChangedCopyWithImpl(this._self, this._then);

  final SettingsThemeChanged _self;
  final $Res Function(SettingsThemeChanged) _then;

/// Create a copy of SettingsEvent
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') $Res call({Object? theme = null,}) {
  return _then(SettingsThemeChanged(
null == theme ? _self.theme : theme // ignore: cast_nullable_to_non_nullable
as ThemePreference,
  ));
}


}

/// @nodoc


class SettingsLanguageChanged implements SettingsEvent {
  const SettingsLanguageChanged(this.languageCode);
  

 final  String? languageCode;

/// Create a copy of SettingsEvent
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$SettingsLanguageChangedCopyWith<SettingsLanguageChanged> get copyWith => _$SettingsLanguageChangedCopyWithImpl<SettingsLanguageChanged>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is SettingsLanguageChanged&&(identical(other.languageCode, languageCode) || other.languageCode == languageCode));
}


@override
int get hashCode {
    return Object.hash(runtimeType,languageCode);
}

@override
String toString() {
    return 'SettingsEvent.languageChanged(languageCode: $languageCode)';
}


}

/// @nodoc
abstract mixin class $SettingsLanguageChangedCopyWith<$Res> implements $SettingsEventCopyWith<$Res> {
  factory $SettingsLanguageChangedCopyWith(SettingsLanguageChanged value, $Res Function(SettingsLanguageChanged) _then) = _$SettingsLanguageChangedCopyWithImpl;
@useResult
$Res call({
 String? languageCode
});




}
/// @nodoc
class _$SettingsLanguageChangedCopyWithImpl<$Res>
    implements $SettingsLanguageChangedCopyWith<$Res> {
  _$SettingsLanguageChangedCopyWithImpl(this._self, this._then);

  final SettingsLanguageChanged _self;
  final $Res Function(SettingsLanguageChanged) _then;

/// Create a copy of SettingsEvent
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') $Res call({Object? languageCode = freezed,}) {
  return _then(SettingsLanguageChanged(
freezed == languageCode ? _self.languageCode : languageCode // ignore: cast_nullable_to_non_nullable
as String?,
  ));
}


}

// dart format on

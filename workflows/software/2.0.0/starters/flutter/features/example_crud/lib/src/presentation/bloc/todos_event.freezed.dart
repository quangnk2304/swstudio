// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'todos_event.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;
/// @nodoc
mixin _$TodosEvent {





@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is TodosEvent);
}


@override
int get hashCode => runtimeType.hashCode;

@override
String toString() {
    return 'TodosEvent()';
}


}

/// @nodoc
class $TodosEventCopyWith<$Res>  {
$TodosEventCopyWith(TodosEvent _, $Res Function(TodosEvent) __);
}


/// Adds pattern-matching-related methods to [TodosEvent].
extension TodosEventPatterns on TodosEvent {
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

@optionalTypeArgs TResult maybeMap<TResult extends Object?>({TResult Function( TodosRequested value)?  requested,TResult Function( TodoAdded value)?  added,TResult Function( TodoToggled value)?  toggled,TResult Function( TodoDeleted value)?  deleted,required TResult orElse(),}){
final _that = this;
switch (_that) {
case TodosRequested() when requested != null:
return requested(_that);case TodoAdded() when added != null:
return added(_that);case TodoToggled() when toggled != null:
return toggled(_that);case TodoDeleted() when deleted != null:
return deleted(_that);case _:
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

@optionalTypeArgs TResult map<TResult extends Object?>({required TResult Function( TodosRequested value)  requested,required TResult Function( TodoAdded value)  added,required TResult Function( TodoToggled value)  toggled,required TResult Function( TodoDeleted value)  deleted,}){
final _that = this;
switch (_that) {
case TodosRequested():
return requested(_that);case TodoAdded():
return added(_that);case TodoToggled():
return toggled(_that);case TodoDeleted():
return deleted(_that);}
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

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>({TResult? Function( TodosRequested value)?  requested,TResult? Function( TodoAdded value)?  added,TResult? Function( TodoToggled value)?  toggled,TResult? Function( TodoDeleted value)?  deleted,}){
final _that = this;
switch (_that) {
case TodosRequested() when requested != null:
return requested(_that);case TodoAdded() when added != null:
return added(_that);case TodoToggled() when toggled != null:
return toggled(_that);case TodoDeleted() when deleted != null:
return deleted(_that);case _:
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

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>({TResult Function()?  requested,TResult Function( String title)?  added,TResult Function( Todo todo)?  toggled,TResult Function( String id)?  deleted,required TResult orElse(),}) {final _that = this;
switch (_that) {
case TodosRequested() when requested != null:
return requested();case TodoAdded() when added != null:
return added(_that.title);case TodoToggled() when toggled != null:
return toggled(_that.todo);case TodoDeleted() when deleted != null:
return deleted(_that.id);case _:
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

@optionalTypeArgs TResult when<TResult extends Object?>({required TResult Function()  requested,required TResult Function( String title)  added,required TResult Function( Todo todo)  toggled,required TResult Function( String id)  deleted,}) {final _that = this;
switch (_that) {
case TodosRequested():
return requested();case TodoAdded():
return added(_that.title);case TodoToggled():
return toggled(_that.todo);case TodoDeleted():
return deleted(_that.id);}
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

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>({TResult? Function()?  requested,TResult? Function( String title)?  added,TResult? Function( Todo todo)?  toggled,TResult? Function( String id)?  deleted,}) {final _that = this;
switch (_that) {
case TodosRequested() when requested != null:
return requested();case TodoAdded() when added != null:
return added(_that.title);case TodoToggled() when toggled != null:
return toggled(_that.todo);case TodoDeleted() when deleted != null:
return deleted(_that.id);case _:
  return null;

}
}

}

/// @nodoc


class TodosRequested implements TodosEvent {
  const TodosRequested();
  






@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is TodosRequested);
}


@override
int get hashCode => runtimeType.hashCode;

@override
String toString() {
    return 'TodosEvent.requested()';
}


}




/// @nodoc


class TodoAdded implements TodosEvent {
  const TodoAdded(this.title);
  

 final  String title;

/// Create a copy of TodosEvent
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TodoAddedCopyWith<TodoAdded> get copyWith => _$TodoAddedCopyWithImpl<TodoAdded>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is TodoAdded&&(identical(other.title, title) || other.title == title));
}


@override
int get hashCode {
    return Object.hash(runtimeType,title);
}

@override
String toString() {
    return 'TodosEvent.added(title: $title)';
}


}

/// @nodoc
abstract mixin class $TodoAddedCopyWith<$Res> implements $TodosEventCopyWith<$Res> {
  factory $TodoAddedCopyWith(TodoAdded value, $Res Function(TodoAdded) _then) = _$TodoAddedCopyWithImpl;
@useResult
$Res call({
 String title
});




}
/// @nodoc
class _$TodoAddedCopyWithImpl<$Res>
    implements $TodoAddedCopyWith<$Res> {
  _$TodoAddedCopyWithImpl(this._self, this._then);

  final TodoAdded _self;
  final $Res Function(TodoAdded) _then;

/// Create a copy of TodosEvent
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') $Res call({Object? title = null,}) {
  return _then(TodoAdded(
null == title ? _self.title : title // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

/// @nodoc


class TodoToggled implements TodosEvent {
  const TodoToggled(this.todo);
  

 final  Todo todo;

/// Create a copy of TodosEvent
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TodoToggledCopyWith<TodoToggled> get copyWith => _$TodoToggledCopyWithImpl<TodoToggled>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is TodoToggled&&(identical(other.todo, todo) || other.todo == todo));
}


@override
int get hashCode {
    return Object.hash(runtimeType,todo);
}

@override
String toString() {
    return 'TodosEvent.toggled(todo: $todo)';
}


}

/// @nodoc
abstract mixin class $TodoToggledCopyWith<$Res> implements $TodosEventCopyWith<$Res> {
  factory $TodoToggledCopyWith(TodoToggled value, $Res Function(TodoToggled) _then) = _$TodoToggledCopyWithImpl;
@useResult
$Res call({
 Todo todo
});


$TodoCopyWith<$Res> get todo;

}
/// @nodoc
class _$TodoToggledCopyWithImpl<$Res>
    implements $TodoToggledCopyWith<$Res> {
  _$TodoToggledCopyWithImpl(this._self, this._then);

  final TodoToggled _self;
  final $Res Function(TodoToggled) _then;

/// Create a copy of TodosEvent
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') $Res call({Object? todo = null,}) {
  return _then(TodoToggled(
null == todo ? _self.todo : todo // ignore: cast_nullable_to_non_nullable
as Todo,
  ));
}

/// Create a copy of TodosEvent
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TodoCopyWith<$Res> get todo {
  
  return $TodoCopyWith<$Res>(_self.todo, (value) {
    return _then(_self.copyWith(todo: value));
  });
}
}

/// @nodoc


class TodoDeleted implements TodosEvent {
  const TodoDeleted(this.id);
  

 final  String id;

/// Create a copy of TodosEvent
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TodoDeletedCopyWith<TodoDeleted> get copyWith => _$TodoDeletedCopyWithImpl<TodoDeleted>(this, _$identity);



@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is TodoDeleted&&(identical(other.id, id) || other.id == id));
}


@override
int get hashCode {
    return Object.hash(runtimeType,id);
}

@override
String toString() {
    return 'TodosEvent.deleted(id: $id)';
}


}

/// @nodoc
abstract mixin class $TodoDeletedCopyWith<$Res> implements $TodosEventCopyWith<$Res> {
  factory $TodoDeletedCopyWith(TodoDeleted value, $Res Function(TodoDeleted) _then) = _$TodoDeletedCopyWithImpl;
@useResult
$Res call({
 String id
});




}
/// @nodoc
class _$TodoDeletedCopyWithImpl<$Res>
    implements $TodoDeletedCopyWith<$Res> {
  _$TodoDeletedCopyWithImpl(this._self, this._then);

  final TodoDeleted _self;
  final $Res Function(TodoDeleted) _then;

/// Create a copy of TodosEvent
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') $Res call({Object? id = null,}) {
  return _then(TodoDeleted(
null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,
  ));
}


}

// dart format on

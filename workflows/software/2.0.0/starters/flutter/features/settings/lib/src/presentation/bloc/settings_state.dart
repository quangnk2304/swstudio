import 'package:feature_kit/feature_kit.dart';
import 'package:freezed_annotation/freezed_annotation.dart';
import 'package:settings/src/domain/entities/app_settings.dart';

part 'settings_state.freezed.dart';

@freezed
abstract class SettingsState with _$SettingsState {
  const factory({
    /// `ready` once saved settings are read, so startup can wait for it.
    @Default(LoadStatus.initial) LoadStatus status,
    @Default(AppSettings()) AppSettings settings,
  }) = _SettingsState;
}

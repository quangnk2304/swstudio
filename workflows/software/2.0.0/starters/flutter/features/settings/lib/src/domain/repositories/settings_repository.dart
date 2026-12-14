import 'package:core/core.dart';
import 'package:settings/src/domain/entities/app_settings.dart';

abstract interface class SettingsRepository {
  /// Defaults when nothing is saved or the saved data is unreadable.
  Future<AppSettings> load();

  Future<Result<void>> save(AppSettings settings);
}

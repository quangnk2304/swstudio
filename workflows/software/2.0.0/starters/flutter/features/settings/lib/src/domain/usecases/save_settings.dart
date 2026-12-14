import 'package:core/core.dart';
import 'package:settings/src/domain/entities/app_settings.dart';
import 'package:settings/src/domain/repositories/settings_repository.dart';

class SaveSettings {
  const new(this._repository);

  final SettingsRepository _repository;

  Future<Result<void>> call(AppSettings settings) => _repository.save(settings);
}

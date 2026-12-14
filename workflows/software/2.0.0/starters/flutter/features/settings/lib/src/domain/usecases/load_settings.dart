import 'package:settings/src/domain/entities/app_settings.dart';
import 'package:settings/src/domain/repositories/settings_repository.dart';

class LoadSettings {
  const new(this._repository);

  final SettingsRepository _repository;

  Future<AppSettings> call() => _repository.load();
}

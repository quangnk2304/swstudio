import 'package:auth/auth.dart';
import 'package:example_crud/example_crud.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:home/home.dart';
import 'package:settings/settings.dart';

/// Every feature module in the app. Order sets the order in menus.
///
/// `dart run tool/register_feature.dart <name>` adds new modules here
/// (before Settings/Account); `tool/remove_feature.dart` removes them.
final List<FeatureModule> featureModules = [
  HomeModule(),
  ExampleCrudModule(),
  SettingsModule(),
  AuthModule(),
];

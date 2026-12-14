// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get common_retry => 'Retry';

  @override
  String get common_cancel => 'Cancel';

  @override
  String get common_save => 'Save';

  @override
  String get common_loading => 'Loading…';

  @override
  String get common_empty => 'Nothing here yet';

  @override
  String get error_generic => 'Something went wrong. Please try again.';

  @override
  String get error_network => 'No internet connection.';

  @override
  String get error_unauthorized =>
      'Your session has expired. Please sign in again.';

  @override
  String get error_not_found => 'Page not found';

  @override
  String get auth_login_title => 'Sign in';

  @override
  String get auth_email => 'Email';

  @override
  String get auth_password => 'Password';

  @override
  String get auth_sign_in => 'Sign in';

  @override
  String get auth_invalid_email => 'Enter a valid email';

  @override
  String get auth_password_required => 'Enter your password';

  @override
  String get auth_invalid_credentials => 'Wrong email or password';

  @override
  String get auth_mock_hint => 'Mock API: any email, password \"password\"';

  @override
  String get auth_account_title => 'Account';

  @override
  String get auth_sign_out => 'Sign out';

  @override
  String get home_menu => 'Menu';

  @override
  String get settings_title => 'Settings';

  @override
  String get settings_theme => 'Theme';

  @override
  String get settings_theme_system => 'System';

  @override
  String get settings_theme_light => 'Light';

  @override
  String get settings_theme_dark => 'Dark';

  @override
  String get settings_language => 'Language';

  @override
  String get settings_language_system => 'System';

  @override
  String get settings_feature_flags => 'Feature flags';

  @override
  String get example_crud_title => 'Todos';

  @override
  String get example_crud_add => 'Add';

  @override
  String get example_crud_new_hint => 'What needs doing?';

  @override
  String get example_crud_title_required => 'Title is required';

  @override
  String get error_startup => 'The app could not start. Please try again.';

  @override
  String get error_invalid_input => 'Please check what you entered.';

  @override
  String get error_not_found_data => 'This item no longer exists.';

  @override
  String get example_crud_title_length => 'Title must be 1 to 200 characters';
}

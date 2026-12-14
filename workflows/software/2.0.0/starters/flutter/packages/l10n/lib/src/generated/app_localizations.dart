import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_vi.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('vi'),
  ];

  /// Button to repeat a failed action
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get common_retry;

  /// Generic cancel button
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get common_cancel;

  /// Generic save button
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get common_save;

  /// Accessibility label while content loads
  ///
  /// In en, this message translates to:
  /// **'Loading…'**
  String get common_loading;

  /// Shown when a list has no items
  ///
  /// In en, this message translates to:
  /// **'Nothing here yet'**
  String get common_empty;

  /// Fallback error message
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Please try again.'**
  String get error_generic;

  /// Shown on NetworkFailure
  ///
  /// In en, this message translates to:
  /// **'No internet connection.'**
  String get error_network;

  /// Shown on UnauthorizedFailure
  ///
  /// In en, this message translates to:
  /// **'Your session has expired. Please sign in again.'**
  String get error_unauthorized;

  /// Shown for an unknown route or a disabled feature
  ///
  /// In en, this message translates to:
  /// **'Page not found'**
  String get error_not_found;

  /// Login page title
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get auth_login_title;

  /// Email field label
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get auth_email;

  /// Password field label
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get auth_password;

  /// Submit login button
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get auth_sign_in;

  /// Email validation error
  ///
  /// In en, this message translates to:
  /// **'Enter a valid email'**
  String get auth_invalid_email;

  /// Password validation error
  ///
  /// In en, this message translates to:
  /// **'Enter your password'**
  String get auth_password_required;

  /// Login rejected by server
  ///
  /// In en, this message translates to:
  /// **'Wrong email or password'**
  String get auth_invalid_credentials;

  /// Hint shown when the fake auth API is on
  ///
  /// In en, this message translates to:
  /// **'Mock API: any email, password \"password\"'**
  String get auth_mock_hint;

  /// Account page title and nav label
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get auth_account_title;

  /// Logout button
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get auth_sign_out;

  /// Home section header for feature entries
  ///
  /// In en, this message translates to:
  /// **'Menu'**
  String get home_menu;

  /// Settings page title and nav label
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get settings_title;

  /// Theme section header
  ///
  /// In en, this message translates to:
  /// **'Theme'**
  String get settings_theme;

  /// Follow device theme
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get settings_theme_system;

  /// Light theme
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get settings_theme_light;

  /// Dark theme
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get settings_theme_dark;

  /// Language section header
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get settings_language;

  /// Follow device language
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get settings_language_system;

  /// Link to the debug flag menu (non-prod)
  ///
  /// In en, this message translates to:
  /// **'Feature flags'**
  String get settings_feature_flags;

  /// Example CRUD page title and nav label
  ///
  /// In en, this message translates to:
  /// **'Todos'**
  String get example_crud_title;

  /// Add todo button
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get example_crud_add;

  /// Hint in the new todo field
  ///
  /// In en, this message translates to:
  /// **'What needs doing?'**
  String get example_crud_new_hint;

  /// Validation for empty todo title
  ///
  /// In en, this message translates to:
  /// **'Title is required'**
  String get example_crud_title_required;

  /// Shown when app startup fails
  ///
  /// In en, this message translates to:
  /// **'The app could not start. Please try again.'**
  String get error_startup;

  /// Fallback for a ValidationFailure without a feature-specific message
  ///
  /// In en, this message translates to:
  /// **'Please check what you entered.'**
  String get error_invalid_input;

  /// Server answered 404 for the requested item
  ///
  /// In en, this message translates to:
  /// **'This item no longer exists.'**
  String get error_not_found_data;

  /// AddTodo rejected the title length
  ///
  /// In en, this message translates to:
  /// **'Title must be 1 to 200 characters'**
  String get example_crud_title_length;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'vi'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
    case 'vi':
      return AppLocalizationsVi();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}

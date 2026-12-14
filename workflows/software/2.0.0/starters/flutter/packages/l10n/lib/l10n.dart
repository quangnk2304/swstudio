/// Localized strings for the whole app.
///
/// Keys are prefixed by owner: `common_`, `error_`, `<feature>_`.
/// Add to `lib/arb/app_en.arb` (with `@key` description) and every other
/// ARB, then run `melos run l10n`.
library;

import 'package:flutter/widgets.dart';
import 'package:l10n/src/generated/app_localizations.dart';

export 'src/generated/app_localizations.dart';

extension L10nX on BuildContext {
  AppLocalizations get l10n => AppLocalizations.of(this);
}

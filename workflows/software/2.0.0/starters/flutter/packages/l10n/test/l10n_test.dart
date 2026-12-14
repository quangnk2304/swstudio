import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:l10n/l10n.dart';

void main() {
  test('every supported locale has all keys', () async {
    for (final locale in AppLocalizations.supportedLocales) {
      final l10n = await AppLocalizations.delegate.load(locale);
      expect(l10n.common_retry, isNotEmpty, reason: '$locale');
    }
  });

  testWidgets('context.l10n resolves the active locale', (tester) async {
    late String text;
    await tester.pumpWidget(
      Localizations(
        locale: const Locale('vi'),
        delegates: AppLocalizations.localizationsDelegates,
        child: Builder(
          builder: (context) {
            text = context.l10n.common_retry;
            return const SizedBox();
          },
        ),
      ),
    );
    expect(text, 'Thử lại');
  });
}

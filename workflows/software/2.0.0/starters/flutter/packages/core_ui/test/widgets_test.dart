import 'package:core/core.dart';
import 'package:core_ui/core_ui.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'helpers.dart';

Widget _app(Widget child, {Locale locale = const Locale('en')}) => MaterialApp(
  theme: AppTheme.light(),
  home: Scaffold(body: localized(child, locale: locale)),
);

void main() {
  testWidgets('ErrorView calls onRetry', (tester) async {
    var retries = 0;
    await tester.pumpWidget(
      _app(ErrorView(message: 'Boom', onRetry: () => retries++)),
    );
    expect(find.text('Boom'), findsOneWidget);
    await tester.tap(find.text('Retry'));
    expect(retries, 1);
  });

  testWidgets('ErrorView hides retry without callback', (tester) async {
    await tester.pumpWidget(_app(const ErrorView(message: 'Boom')));
    expect(find.byType(OutlinedButton), findsNothing);
  });

  testWidgets('failure messages are localized', (tester) async {
    await tester.pumpWidget(
      _app(
        const ErrorView.failure(UnauthorizedFailure()),
        locale: const Locale('vi'),
      ),
    );
    expect(
      find.text('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'),
      findsOneWidget,
    );
  });

  testWidgets('5xx server message is replaced by a generic one', (
    tester,
  ) async {
    await tester.pumpWidget(
      _app(
        const ErrorView.failure(
          ServerFailure('NullPointerException at Foo.java:42', statusCode: 500),
        ),
      ),
    );
    expect(find.textContaining('NullPointer'), findsNothing);
    expect(
      find.text('Something went wrong. Please try again.'),
      findsOneWidget,
    );
  });

  testWidgets('4xx without a server message is localized', (tester) async {
    await tester.pumpWidget(
      _app(
        const ErrorView.failure(
          ServerFailure('Server error (404)', statusCode: 404),
        ),
        locale: const Locale('vi'),
      ),
    );
    expect(find.textContaining('Server error'), findsNothing);
    expect(find.text('Mục này không còn tồn tại.'), findsOneWidget);
  });

  testWidgets('validation failure falls back to a localized message', (
    tester,
  ) async {
    await tester.pumpWidget(
      _app(const ErrorView.failure(ValidationFailure('some_code'))),
    );
    expect(find.text('some_code'), findsNothing);
    expect(find.text('Please check what you entered.'), findsOneWidget);
  });

  testWidgets('server message passes through', (tester) async {
    await tester.pumpWidget(
      _app(
        const ErrorView.failure(
          ServerFailure(
            'Email taken',
            statusCode: 422,
            serverMessage: 'Email taken',
          ),
        ),
      ),
    );
    expect(find.text('Email taken'), findsOneWidget);
  });

  testWidgets('appColors falls back when extension missing', (tester) async {
    late AppColors colors;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) {
            colors = context.appColors;
            return const SizedBox();
          },
        ),
      ),
    );
    expect(colors, AppColors.light);
  });
}

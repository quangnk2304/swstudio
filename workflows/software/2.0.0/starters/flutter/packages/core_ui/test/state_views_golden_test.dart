import 'dart:async';

import 'package:alchemist/alchemist.dart';
import 'package:core/core.dart';
import 'package:core_ui/core_ui.dart';
import 'package:flutter/material.dart';

import 'helpers.dart';

void main() {
  unawaited(
    goldenTest(
      'state views',
      fileName: 'state_views',
      builder: () => GoldenTestGroup(
        columns: 2,
        scenarioConstraints: const BoxConstraints.tightFor(
          width: 240,
          height: 200,
        ),
        children: [
          GoldenTestScenario(
            name: 'empty',
            child: localized(const EmptyView()),
          ),
          GoldenTestScenario(
            name: 'error with retry',
            child: localized(ErrorView(message: 'Boom', onRetry: () {})),
          ),
          GoldenTestScenario(
            name: 'error from failure',
            child: localized(const ErrorView.failure(NetworkFailure())),
          ),
          GoldenTestScenario(
            name: 'dark theme',
            child: Theme(
              data: AppTheme.dark(),
              child: localized(const EmptyView()),
            ),
          ),
        ],
      ),
    ),
  );
}

import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

class LoadingView extends StatelessWidget {
  const new({super.key});

  @override
  Widget build(BuildContext context) => Center(
    child: CircularProgressIndicator(
      semanticsLabel: context.l10n.common_loading,
    ),
  );
}

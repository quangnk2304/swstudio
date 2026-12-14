import 'package:auth/src/presentation/bloc/auth_bloc.dart';
import 'package:auth/src/presentation/bloc/auth_event.dart';
import 'package:auth/src/presentation/bloc/auth_state.dart';
import 'package:core_ui/core_ui.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

class AccountPage extends StatelessWidget {
  const new({super.key});

  @override
  Widget build(BuildContext context) {
    final bloc = context.di<AuthBloc>();
    return Scaffold(
      appBar: AppBar(title: Text(context.l10n.auth_account_title)),
      body: BlocBuilder<AuthBloc, AuthState>(
        bloc: bloc,
        builder: (context, state) => ListView(
          padding: const EdgeInsets.all(AppSpacing.md),
          children: [
            if (state case Authenticated(:final user))
              ListTile(
                leading: const CircleAvatar(child: Icon(Icons.person)),
                title: Text(user.name),
                subtitle: Text(user.email),
              ),
            const SizedBox(height: AppSpacing.lg),
            OutlinedButton.icon(
              key: const Key('account_sign_out'),
              onPressed: () => bloc.add(const AuthEvent.logoutRequested()),
              icon: const Icon(Icons.logout),
              label: Text(context.l10n.auth_sign_out),
            ),
          ],
        ),
      ),
    );
  }
}

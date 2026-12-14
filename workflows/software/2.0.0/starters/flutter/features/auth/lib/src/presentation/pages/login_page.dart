import 'package:auth/src/domain/usecases/login.dart';
import 'package:auth/src/presentation/bloc/login_bloc.dart';
import 'package:auth/src/presentation/bloc/login_event.dart';
import 'package:auth/src/presentation/bloc/login_state.dart';
import 'package:core/core.dart';
import 'package:core_ui/core_ui.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

class LoginPage extends StatelessWidget {
  const new({
    this.showMockHint = false,
    this.showDebugMenu = false,
    this.autoLogin,
    super.key,
  });

  final bool showMockHint;
  final bool showDebugMenu;

  /// Dev only: submit these credentials as soon as the page opens, so
  /// self-tests on a simulator need no typing.
  final ({String email, String password})? autoLogin;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) {
      final bloc = context.di<LoginBloc>();
      if (autoLogin case (:final email, :final password)) {
        bloc.add(LoginEvent.submitted(email: email, password: password));
      }
      return bloc;
    },
    child: _LoginView(showMockHint: showMockHint, showDebugMenu: showDebugMenu),
  );
}

class _LoginView extends StatefulWidget {
  const new({required this.showMockHint, required this.showDebugMenu});

  final bool showMockHint;
  final bool showDebugMenu;

  @override
  State<_LoginView> createState() => _LoginViewState();
}

class _LoginViewState extends State<_LoginView> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();

  static final _emailRe = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  void _submit() {
    if (!_form.currentState!.validate()) return;
    context.read<LoginBloc>().add(
      LoginEvent.submitted(email: _email.text, password: _password.text),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.auth_login_title),
        actions: [
          if (widget.showDebugMenu)
            IconButton(
              tooltip: 'Feature flags',
              icon: const Icon(Icons.flag_outlined),
              onPressed: () => context.push(ShellRoutes.debugFlags),
            ),
        ],
      ),
      body: BlocBuilder<LoginBloc, LoginState>(
        builder: (context, state) {
          final submitting = state.status == LoadStatus.loading;
          final error = switch (state.failure) {
            null => null,
            UnauthorizedFailure() => l10n.auth_invalid_credentials,
            ValidationFailure(code: Login.credentialsRequired) =>
              l10n.auth_password_required,
            final f => f.localizedMessage(context),
          };
          return Form(
            key: _form,
            child: ListView(
              padding: const EdgeInsets.all(AppSpacing.lg),
              children: [
                if (widget.showMockHint) ...[
                  Text(l10n.auth_mock_hint, style: context.textTheme.bodySmall),
                  const SizedBox(height: AppSpacing.md),
                ],
                TextFormField(
                  key: const Key('login_email'),
                  controller: _email,
                  decoration: InputDecoration(labelText: l10n.auth_email),
                  keyboardType: TextInputType.emailAddress,
                  autofillHints: const [AutofillHints.email],
                  textInputAction: TextInputAction.next,
                  validator: (v) => _emailRe.hasMatch(v?.trim() ?? '')
                      ? null
                      : l10n.auth_invalid_email,
                ),
                const SizedBox(height: AppSpacing.md),
                TextFormField(
                  key: const Key('login_password'),
                  controller: _password,
                  decoration: InputDecoration(labelText: l10n.auth_password),
                  obscureText: true,
                  autofillHints: const [AutofillHints.password],
                  onFieldSubmitted: (_) => _submit(),
                  validator: (v) =>
                      (v ?? '').isEmpty ? l10n.auth_password_required : null,
                ),
                if (error != null) ...[
                  const SizedBox(height: AppSpacing.md),
                  Text(error, style: TextStyle(color: context.colors.error)),
                ],
                const SizedBox(height: AppSpacing.lg),
                FilledButton(
                  key: const Key('login_submit'),
                  onPressed: submitting ? null : _submit,
                  child: submitting
                      ? const SizedBox.square(
                          dimension: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : Text(l10n.auth_sign_in),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

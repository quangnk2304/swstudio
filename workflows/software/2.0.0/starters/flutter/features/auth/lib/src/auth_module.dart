import 'package:auth/src/data/datasources/auth_local_data_source.dart';
import 'package:auth/src/data/datasources/auth_remote_data_source.dart';
import 'package:auth/src/data/datasources/fake_auth_remote_data_source.dart';
import 'package:auth/src/data/repositories/auth_repository_impl.dart';
import 'package:auth/src/data/repositories/auth_token_refresher.dart';
import 'package:auth/src/domain/repositories/auth_repository.dart';
import 'package:auth/src/domain/usecases/login.dart';
import 'package:auth/src/domain/usecases/logout.dart';
import 'package:auth/src/domain/usecases/restore_session.dart';
import 'package:auth/src/presentation/bloc/auth_bloc.dart';
import 'package:auth/src/presentation/bloc/auth_event.dart';
import 'package:auth/src/presentation/bloc/auth_state.dart';
import 'package:auth/src/presentation/bloc/login_bloc.dart';
import 'package:auth/src/presentation/pages/account_page.dart';
import 'package:auth/src/presentation/pages/login_page.dart';
import 'package:core/core.dart';
import 'package:core_network/core_network.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

const FeatureFlag<bool> authEnabled = FeatureFlag(
  'auth.enabled',
  true,
  description: 'Require sign in',
  remote: false,
);

const FeatureFlag<bool> authMockApi = FeatureFlag(
  'auth.mock_api',
  false,
  description: 'Fake local auth API (restart to apply)',
  remote: false,
);

const FeatureFlag<bool> authDevAutoLogin = FeatureFlag(
  'auth.dev_auto_login',
  false,
  description: 'Dev: sign in automatically with the mock API (restart)',
  remote: false,
);

abstract final class AuthRoutes {
  static const login = '/auth/login';
  static const account = '/auth/account';
}

class AuthModule extends FeatureModule {
  late GetIt _di;
  StreamListenable? _refresh;

  @override
  String get name => 'auth';

  @override
  FeatureFlag<bool> get enabledFlag => authEnabled;

  @override
  List<FeatureFlag<Object>> get flags => [
    authEnabled,
    authMockApi,
    authDevAutoLogin,
  ];

  @override
  void registerDependencies(GetIt di) {
    _di = di;
    di
      ..registerLazySingleton<AuthRemoteDataSource>(
        () => di<FlagService>().isEnabled(authMockApi)
            ? FakeAuthRemoteDataSource(di<KeyValueStore>())
            : AuthApi(di<Dio>()),
      )
      ..registerLazySingleton(
        () => AuthLocalDataSource(di<SecureStore>(), di<KeyValueStore>()),
      )
      ..registerLazySingleton<AuthRepository>(
        () => AuthRepositoryImpl(di(), di()),
      )
      ..registerLazySingleton<SessionRefresher>(
        () => AuthTokenRefresher(di(), di()),
      )
      ..registerFactory(() => Login(di()))
      ..registerFactory(() => Logout(di()))
      ..registerFactory(() => RestoreSession(di()))
      ..registerLazySingleton(
        () => AuthBloc(
          restoreSession: di(),
          logout: di(),
          sessionEvents: di<SessionEvents>(),
        ),
        dispose: (c) => c.close(),
      )
      ..registerFactory(() => LoginBloc(di(), di()));
  }

  /// Waits for the restored session so the guard decides before the
  /// first frame.
  @override
  Future<void> init(GetIt di) async {
    final bloc = di<AuthBloc>()..add(const AuthEvent.restoreRequested());
    await bloc.stream.firstWhere((s) => s is! AuthUnknown);
  }

  @override
  List<RouteBase> get routes => [
    GoRoute(
      path: AuthRoutes.login,
      builder: (context, _) {
        final config = context.di<AppConfig>();
        final flags = context.di<FlagService>();
        final mock = flags.isEnabled(authMockApi);
        return LoginPage(
          showMockHint: mock,
          // Never outside dev builds with the fake API.
          autoLogin: !config.isProd && mock && flags.isEnabled(authDevAutoLogin)
              ? (
                  email: 'dev@example.com',
                  password: FakeAuthRemoteDataSource.password,
                )
              : null,
          showDebugMenu: !config.isProd,
        );
      },
    ),
    GoRoute(path: AuthRoutes.account, builder: (_, _) => const AccountPage()),
  ];

  @override
  List<NavEntry> get navEntries => [
    NavEntry(
      path: AuthRoutes.account,
      icon: Icons.person_outline,
      label: (context) => context.l10n.auth_account_title,
    ),
  ];

  @override
  Listenable get refreshListenable =>
      _refresh ??= StreamListenable(_di<AuthBloc>().stream);

  /// Signed out users only reach `/auth/*` and shell debug pages.
  @override
  GoRouterRedirect get redirect => (context, state) {
    final loggedIn = _di<AuthBloc>().isAuthenticated;
    final path = state.matchedLocation;
    final atLogin = path == AuthRoutes.login;
    if (!loggedIn && !atLogin && !path.startsWith('/debug/')) {
      final from = state.uri.toString();
      return Uri(
        path: AuthRoutes.login,
        queryParameters: from == ShellRoutes.home ? null : {'from': from},
      ).toString();
    }
    if (loggedIn && atLogin) {
      return state.uri.queryParameters['from'] ?? ShellRoutes.home;
    }
    return null;
  };
}

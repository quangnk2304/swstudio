# Flutter Template: working rules for Claude

AI-first Flutter template: clean architecture, Bloc, feature modules with
local and remote flags, and 3 environments (dev, stg, prod). New projects
start from it with `/bootstrap-project`. Everything below is enforced by
`melos run verify`, so follow it and let the tools catch mistakes.

## Definition of done

A task is done only when **`melos run verify` passes** (format, analyze
with `--fatal-infos`, architecture check, all tests, and >= 80% line
coverage of each feature's domain, data and bloc code). The Stop hook runs
`tool/verify_changed.sh` on the packages you touched and blocks finishing
when it fails. For UI flows also run `/self-test`.

Never skip, `// ignore:` or delete a failing check to get green. Fix the
cause. If a rule is truly wrong, say so to the user.

## Commands

Flutter comes from FVM. When `flutter` is not on PATH: `source tool/env.sh`
(sets PATH, does not change directory).

| Task | Command |
|---|---|
| **First, after cloning** | `melos run setup` (pub get + `mason get`) |
| Verify (DoD) | `melos run verify` |
| Verify changed packages only | `tool/verify_changed.sh` |
| Verify + native builds | `melos run verify:full` |
| Codegen (freezed/json) | `melos run gen` or `dart run build_runner build -d` in the package |
| Strings | edit `packages/l10n/lib/arb/*.arb`, then `melos run l10n` |
| Env config | edit `config/flavors.yaml`, then `melos run flavors` |
| New feature | `mason make feature --name <snake> --entity <snake> --list true --detail true -o .` then `dart run tool/register_feature.dart <snake> --title "Title" --title-vi "Tiêu đề"` |
| Remove feature | `dart run tool/remove_feature.dart <snake>` |
| Use case | `mason make usecase --feature <f> --name "set favorite" --method setFavorite --repository <entity> -o .` |
| Extra screen bloc | `mason make bloc --feature <f> --name "<screen>" -o .` |
| E2E self-test | `melos run test:e2e`; with several devices booted `E2E_DEVICE=<udid> melos run test:e2e` |
| Auto-fix lints | `dart fix --apply` (one path per call: root, or a package dir) |
| Run app | `cd apps/app && flutter run --flavor dev --dart-define-from-file=../../config/dev.json` |

## Layout

```
apps/app/            shell: main, bootstrap (DI), router, App, debug flag page
packages/
  core/              Result, Failure, AppConfig, SessionEvents, storage contracts (pure Dart)
  core_network/      createDio, AuthInterceptor, guard() -> Result
  core_storage/      SharedPrefs / SecureStorage implementations
  feature_flags/     FeatureFlag, FlagService, RemoteFlagSource (Noop, Json)
  feature_flags_firebase/  Firebase Remote Config source (not wired by default)
  feature_kit/       FeatureModule, FeatureRegistry, NavEntry, context.di<T>(), re-exports bloc/get_it/go_router
  core_ui/           AppTheme, tokens, LoadingView/EmptyView/ErrorView, failure messages
  l10n/              ARB files + generated AppLocalizations (context.l10n)
  test_utils/        In-memory stores, FakeRemoteFlagSource
features/
  auth/ home/ settings/
  example_crud/      extra example (mutations, optimistic updates). Bootstrap removes it;
                     the patterns below point at code that stays.
bricks/              mason templates (feature, usecase, bloc)
config/flavors.yaml  single source of truth for environments
tool/                verify, architecture, flavor, register, namespace scripts
```

## Architecture rules (checked by `tool/check_architecture.dart`)

Each feature is a package: `features/<name>/lib/src/{domain,data,presentation}`.

- **domain**: entities (freezed), repository interfaces, use cases. Pure
  Dart. No `flutter`, `dio`, `core_network`, `core_storage`, no `data/` or
  `presentation/` imports.
- **data**: DTOs (freezed + json), data sources (Dio API plus a Fake for
  the `mock_api` flag), repository implementations. Repositories return
  `Result<T>`. Wrap remote calls in `guard()`, never throw across layers.
  Test `*Api` classes with `FakeHttpAdapter` from test_utils.
- **presentation**: **Bloc** (never Cubit) with freezed events and freezed
  state, pages, widgets. Calls use cases only, never `data/`. One event
  factory per user action or trigger (`XEvent.requested()`,
  `XEvent.submitted(...)`); widgets only `bloc.add(...)` and read state.
  `extends Cubit<` fails the architecture check. Pick an event
  transformer from `bloc_concurrency` (re-exported by feature_kit):
  `droppable()` for submits, `restartable()` for loads/search,
  `sequential()` for mutations with optimistic updates.
- **Cross-feature**: import another feature only through its public file
  `package:<f>/<f>.dart`, never `src/`. Prefer shared code in `packages/`
  or communication through `feature_kit` / `core` (e.g. `SessionEvents`,
  `AppearanceController`, `NavEntry`).
- **Tests mirror lib**: every file in `domain/usecases/`,
  `data/repositories/` and `presentation/bloc/` needs
  `test/<same path>_test.dart` (`*_state.dart` / `*_event.dart` exempt).

Mason prompts for any variable you do not pass and then fails without a
terminal, so always pass every variable shown above. Bricks leave
`// TODO(template)` where you must decide something (endpoints, stub
signatures); the architecture check fails until each one is resolved.

**State shape** (one for every screen): a freezed class with
`@Default(LoadStatus.initial) LoadStatus status`, the screen's data, and
`Failure? failure`. `status == failure` shows `ErrorView`; a failed
action keeps `status == ready`, sets `failure`, and the page shows a
snackbar. Examples that survive bootstrap: `LoginState` in `features/auth`
and every brick-generated `*_list_state.dart` / `*_detail_state.dart`.

Errors: map to a `Failure` subtype (`NetworkFailure`, `ServerFailure`,
`UnauthorizedFailure`, `CacheFailure`, `ValidationFailure`,
`UnknownFailure`). UI shows `failure.localizedMessage(context)` or
`ErrorView.failure(...)`. Domain code has no l10n: use cases return
`ValidationFailure(code)` with a `static const` code, and the page maps
that code to a `<feature>_` string (see `Login.credentialsRequired` in
`LoginPage`). A 4xx is shown only
when the server wrote a message; 404 and others get localized text.

## Feature modules

A feature exposes only its `FeatureModule` (plus route constants and flags)
from `lib/<name>.dart`. Register modules in `apps/app/lib/features.dart`.

`FeatureModule` gives: `name`, `enabledFlag`, `flags`,
`registerDependencies(GetIt)`, `init(GetIt)`, `routes`, `navEntries`,
`redirect`, `refreshListenable`. Routes of a disabled module are not
mounted, so deep links show "not found". DI is registered for every
module, so prefer `registerLazySingleton` / `registerFactory`.

Widgets resolve dependencies with `context.di<T>()`. Tests provide a
container with `RepositoryProvider.value(value: GetIt.asNewInstance()..)`.

## Cross-feature navigation

The target feature exports its route builders (`ReaderRoutes.detail(id)`)
and its `enabled` flag from `lib/<f>.dart`. The caller adds the target as
a path dependency, navigates with `context.push(ReaderRoutes.detail(id))`,
and hides or disables the entry when
`context.di<FlagService>().isEnabled(readerEnabled)` is false (otherwise
the user lands on "not found"). Never navigate with string literals.
Implement the target feature first.

Widget tests for such a caller need flags in the container:
`di.registerSingleton(await testFlags({'reader.enabled': true}))`
(`testFlags` is in test_utils).

Features that read the same backend resource each keep their own entity,
DTO and fake (no shared domain package for one endpoint). Keep the fake
ids identical so links work in dev, and note the coupling in both fakes'
doc comments. Promote to a shared package in `packages/` only when three
or more features need the same model.

## Feature flags

- Declare `const xFlag = FeatureFlag('<feature>.<name>', default, description: ...)`
  in the module and add it to `flags` (it then shows in the debug menu).
- Priority: dev override (debug menu, never in prod) > remote > local
  default (`flags:` in `config/flavors.yaml`) > code default.
- Read with `context.di<FlagService>().isEnabled(flag)` or `watch(flag)`.
- Remote provider is chosen per flavor: `none` | `json` | `firebase`.
- Security-sensitive flags (auth gates, `*.mock_api`) set `remote: false`
  so a remote config can never change them in production.
- With a cache, startup does not wait for the remote fetch; flags refresh
  on resume after `remoteFlags.ttlSeconds`.
- Every feature has `<feature>.enabled` and, when it calls an API,
  `<feature>.mock_api` (fake data source, on in dev by default).

## Environments

Edit `config/flavors.yaml` only (app name, applicationId, bundleId, API
URL, remote flag provider, local flags), then `melos run flavors`. It
regenerates `config/<flavor>.json` (dart-defines read by
`AppConfig.fromEnvironment()`), Android productFlavors, iOS xcconfigs and
schemes, and VS Code launch configs. Do not edit generated files by hand.
The base native namespace changes with `dart run tool/set_namespace.dart com.acme.app`.

## Conventions

- Dart 3.13 style: constructors are written `new(...)` / `const new(...)`
  and `const factory(...)`. Run `dart fix --apply` after writing code;
  freezed handles the new syntax.
- Generated files (`*.g.dart`, `*.freezed.dart`, `lib/src/generated/`)
  are committed. Regenerate after changing annotated classes.
- Strings: never hard-code user-facing text. Keys are prefixed by owner
  (`common_`, `error_`, `<feature>_`). Add to `app_en.arb` with an
  `@key` description and to every other ARB.
- UI: use `AppSpacing`/`AppRadius`, `context.colors`/`textTheme`, and the
  core_ui state views. No raw colors or magic paddings.
- Widget keys for tests: `Key('<feature>_<element>')`.
- One public class per file. File names snake_case and match the class.
- Dependencies: add only with a reason, through `flutter pub add` in the
  package. Pure Dart packages stay free of Flutter.

## Skills

| Skill | Use for |
|---|---|
| `/bootstrap-project` | Start a new project from `PROJECT_SPEC.md` |
| `/new-feature` | Add a feature package end to end |
| `/add-endpoint` | Add an API call through data, domain and presentation |
| `/add-flag` | Add a feature flag (local + remote) |
| `/add-flag-provider` | Wire Firebase or another remote flag provider |
| `/env-config` | Change environment values or add a flavor |
| `/self-test` | Verify, run E2E on a simulator, check screenshots |
| `/fix-bug` | Reproduce with a failing test, fix the root cause, keep the regression test |
| `/review-code` | Review a diff or branch against these rules, ranked findings |

## Auth and HTTP

- `createDio` adds the bearer token, refreshes once on 401 through the
  auth feature's `SessionRefresher` (`POST /auth/refresh`) and retries.
  If that fails, `SessionEvents.unauthorized` fires and auth signs out
  locally. Mark requests with `extra`: `AuthInterceptor.skipAuth` (public
  endpoints), `AuthInterceptor.ignoreUnauthorized` (logout).
- HTTP logs never include headers. Bodies are logged only in dev, with
  password/token/secret keys masked. Do not add other loggers for traffic.
- A module's `init` is bounded (8 s) and its errors are logged, never
  fatal. Startup failures show `StartupErrorApp` with retry.

## Don't

- Don't call Dio or storage from presentation, or Flutter from domain.
- Don't throw from repositories. Return `Err(Failure)`.
- Don't read `String.fromEnvironment` outside `AppConfig`.
- Don't hard-code flavor checks for features. Use a flag.
- Don't commit secrets. API keys for prod come from CI secrets, not `flavors.yaml`.

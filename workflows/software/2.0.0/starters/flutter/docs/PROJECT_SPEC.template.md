# Project spec

Copy to `PROJECT_SPEC.md` at the repo root, fill it in, then run
`/bootstrap-project`. Leave a field empty when unknown and Claude will ask.

## Identity
- App name (prod):
- Namespace (reverse DNS, e.g. com.acme.shop):
- Brand seed color (hex):
- Locales (first is default): en, vi

## Environments
| Flavor | App name | API base URL | Remote flags (none/json/firebase) | Flags URL (json only, else empty) | Flag refresh TTL (s, default 300) |
|---|---|---|---|---|---|
| dev | <name> DEV | | none | | |
| stg | <name> STG | | none | | |
| prod | <name> | | none | | |

## Template features
- auth (email + password login, session restore, guard): yes / no
  - Endpoints if different from `POST /auth/login`, `POST /auth/refresh`,
    `GET /auth/me`, `POST /auth/logout`:
- settings (theme, language): yes / no
- home (menu of features): yes / no

## Features
Repeat per feature.

### <feature name>
Package names are snake_case and not Dart keywords (`library` becomes
`book_library`); the title shown to users is separate.
- Title shown in the app (en / vi):
- Purpose:
- Screens: list / detail (by id) / both, and main actions:
- Opens (screens of other features it links to) / opened from:
- Shares backend data with (features reading the same endpoints):
- Entity fields:
- Endpoints (method, path, request, response):
- Flags beyond `<feature>.enabled` / `<feature>.mock_api`:
- Rules and edge cases:

## Main user flow (for the E2E self-test)
1.

## Out of scope / later
-

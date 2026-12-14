# StarterApp

SwiftUI starter app for iPhone and iPad with Dev/Staging/Production builds, modular Swift packages,
typed feature flags and Alamofire networking. Built for AI-assisted development: see [CLAUDE.md](CLAUDE.md).

<!-- TEMPLATE-ONLY BEGIN -->
## Use as a template

```bash
./Scripts/create-project.sh --name "My Notes" --org com.mycompany --output ../MyNotes
```

Creates a standalone project named `MyNotes` (ASCII, no spaces or diacritics) with bundle ID base
`com.mycompany.mynotes`. Details: [AI/workflows.md](AI/workflows.md). Template checks: `make test-generator`,
`make sample`.
<!-- TEMPLATE-ONLY END -->

## Requirements

- Xcode 27.1 (Swift 6.4) with an iOS Simulator runtime. No Apple Developer account needed for simulator builds.

## Getting started

```bash
make setup                       # checks Xcode, resolves Swift packages (Alamofire 5.12.2)
make build ENV=dev               # also: staging, production; MODE=Release for release builds
make test ENV=dev                # unit tests on the first available iPhone simulator
make test-ui ENV=dev             # UI smoke tests on an iPhone and an iPad simulator
make validate                    # build settings, config files, module boundaries
make archive ENV=production      # Release-Production archive (unsigned unless DEVELOPMENT_TEAM is set)
```

Options: `DERIVED_DATA=<path>` (default `build/DerivedData`), `DESTINATION='platform=iOS Simulator,id=<UDID>'`.
Open `StarterApp.xcodeproj` and pick a scheme `StarterApp-Dev|Staging|Production` to run from Xcode.

## Environments

| Environment | Bundle ID | Display name | Config |
|---|---|---|---|
| Dev | `<base>.dev` | `StarterAppDev` | `Config/Resources/AppConfig/AppConfig-Dev.json` |
| Staging | `<base>.staging` | `StarterAppStaging` | `AppConfig-Staging.json` |
| Production | `<base>` | `StarterApp` | `AppConfig-Production.json` |

`<base>` and the display name come from `Config/Identity.xcconfig`; the API base URL comes from the
`AppConfig-<Env>.json` file (not xcconfig, which treats `//` as a comment). All of `Config/` is visible in Xcode. Each build contains only its own config,
copied as `AppConfig.json`; `make build` validates the built app afterwards.

## Troubleshooting

- **Tests hang at start:** DerivedData is on an external volume and macOS is waiting for a removable-volume
  privacy prompt. Allow it, or use `DERIVED_DATA=` on an internal disk.
- **"declares environment 'X', expected 'Y'" at build time:** the `environment` field in `AppConfig-<Env>.json`
  does not match its file name.
- **"no available iPhone simulator":** install an iOS Simulator runtime (Xcode > Settings > Components) or pass
  `DESTINATION=` / `SIM_IPHONE=` / `SIM_IPAD=` with a simulator UDID (`xcrun simctl list devices available`).
- **Package resolution fails offline:** `make setup` needs network access once to fetch Alamofire.

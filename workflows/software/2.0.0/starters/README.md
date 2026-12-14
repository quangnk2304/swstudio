# Starters

Starter projects the coding AI may build from at the `build` stage.
The studio never copies them itself: `swstudio new` ignores this folder, and no starter is chosen before the `spec` gate is approved.

## Layout

```text
starters/
├── README.md          # this file
└── <starter-name>/    # one directory per starter, e.g. flutter/, ios-native/, android-native/
    ├── STARTER.md     # required: what this starter is (see below)
    └── …              # the starter's source files
```

## `STARTER.md`

The coding AI reads this file to decide whether the starter matches the approved technology. Start it with:

```markdown
# <Starter name>

- Technology: <framework/language, e.g. Flutter (Dart)>
- Platforms: <e.g. iOS, Android>
- Identifiers to rename: <app name, bundle id, package name, … and where they live>
```

If the starter ships a generator, add a `## Creation command` section with the exact command. Point its output at a temporary directory, and list the steps for moving the result into an existing AI Studio project. The coding AI then uses that command instead of copying and renaming by hand (see `ios-native/STARTER.md`).

Then add the four contract sections (v2), each as a `## ` heading:

- `## Commands`: one fenced `yaml` block in the shape of `docs/spec/commands.yaml` (`schema_version: 1`, `platforms.<id>` with `test`, `lint`, `build`, `run`, `package`; leave out what does not apply). The architect starts `commands.yaml` from it.
- `## Design tokens`: which files the implementer generates from `docs/spec/design/tokens.json`.
- `## CI`: the CI workflow the starter ships and what it runs.
- `## Acceptance channel`: how a build reaches the Human for `human-acceptance` on each platform (UPGRADE_PLAN §4.2).

Then add anything else the AI needs to adapt it, such as setup commands, folders to keep or drop, and conventions.

## Rules

- Add, change or remove starters freely. Starters are reference material, not workflow facts, so editing them needs no new workflow version.
- Never commit a `.git` directory inside a starter. The AI copies starters without `.git` either way.
- Keep secrets, signing files and generated build output out of starters.
- When no starter matches the approved technology, the AI scaffolds the project with that technology's official tooling.

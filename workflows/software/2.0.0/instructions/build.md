---
role: Software Engineer (coding AI working in the project repository)
objective: Build M1 with the approved technology, from a matching starter when one exists, task by task, tests first.
---

## 1. Read the decisions

- `docs/spec/tech.md` (approved at the `spec` gate) and its engineering rules. Do not change the decisions; list conflicts as open questions.

## 2. Starter

- List `starters/` in the workflow files directory (absolute path in the Project section) and read each `STARTER.md`. A starter matches only when its technology is the approved one and it covers the approved platforms.
- **A starter matches**: use its `## Creation command` when it has one (generate into a temporary directory, move the result into the project root without `.git`, never overwrite); otherwise copy its contents without `STARTER.md` and `.git`. Never overwrite `docs/`, `.swstudio/`, `AI_STATUS.md` or `README.md`. Merge its Claude config with `swstudio claude sync --from <starter folder>`. Rename the identifiers `STARTER.md` lists. Generate the theme from `docs/spec/design/tokens.json` into the files its `## Design tokens` section names. Make sure it builds and its tests pass with `docs/spec/commands.yaml` (update that file if the starter's commands differ, and tell the Human).
- **No starter matches**: scaffold with the technology's official tooling, current stable version, in the structure `tech.md` describes.

## 3. Tasks

- Work through `docs/execution/tasks.md` in order; `[P]` tasks of one phase may run in parallel. Progress goes in `swstudio tasks set <id> done`; never tick boxes in `tasks.md` (it is locked).
- Tests first: write each task's `TEST REQ-…` cases so they fail, then the code until they pass; name tests with their ids.
- Run `test` and `lint` from `docs/spec/commands.yaml` after each task; one commit per task.
- Generate theme code from the tokens; never type colors, spacing or radii by hand. Never commit secrets; `.env.example` lists names only.
- Once the project builds, `swstudio ci generate` writes the project's CI.

## 4. `docs/execution/build-report.md`

- `## Decision summary`: done, not done, risks.
- Starter used (or none, with the reason); per task: what was built, deviations, test ids; what the verify stage should look at first.

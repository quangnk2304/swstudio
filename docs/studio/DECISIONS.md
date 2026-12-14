# Decisions

Supports [`SPEC.md`](SPEC.md). Each entry resolves an ambiguity with the simplest interpretation consistent with SPEC.
If a decision conflicts with SPEC, SPEC wins and the decision must be corrected.

## D-001 — SPEC promotion (2026-10-18)

The reviewed plan `AI_INDIE_STUDIO_FINAL_PLAN.md` was moved unchanged to `docs/studio/SPEC.md` (SPEC §69).
It was untracked, so a plain `mv` was used. No root copy remains.
The bootstrap prompt is not a specification and is not part of this repository.

## D-002 — `next` on a gated stage

`next` validates requires and outputs, then sets `current_gate` to the stage's gate ID and `status: WAITING_FOR_HUMAN`, and appends `GATE_PENDING`.
It does not transition. `current_stage` stays on the gated stage.

## D-003 — `next` while waiting

`next` with `status: WAITING_FOR_HUMAN` returns `TransitionInvalid` and suggests `aistudio approve`.

## D-004 — Terminal stage

A terminal stage has no `next`. `next` on it validates requires and outputs, adds it to `completed_stages`, and sets `status: COMPLETED`.
`current_stage` stays on the terminal stage. Any further `next` or `approve` returns `TransitionInvalid` / `GateNotPending`.

## D-005 — Statuses used in V0.1

Schema accepts all six statuses (SPEC §10). V0.1 commands only produce `READY`, `WAITING_FOR_HUMAN` and `COMPLETED`.
`IN_PROGRESS`, `BLOCKED`, `FAILED` and gate state `rejected` are reserved for later versions.
There is no `reject` command. "Change direction / pause / stop" (SPEC §24) means the Human edits artifacts and does not approve.

## D-006 — `gate.required`

V0.1 accepts only `required: true` (or omitted, defaulting to `true`). `false` is rejected as `WorkflowInvalid` because optional gate semantics are undefined.

## D-007 — Extra workflow validation

In addition to SPEC §14, a manifest is invalid when:

- a `requires` path is not an output of an earlier stage (bootstrap artifacts count as outputs of `initial_stage`);
- more than one stage points `next` at the same stage (keeps the graph a single linear chain);
- a template contains `.aistudio/`, `AI_STATUS.md` or `.git` (a template `.git/config` or hook would execute commands on the user's next git command);
- the manifest has unknown keys (strict schema; blocks smuggled `run`/`command` fields).

## D-008 — Corrupt project metadata

Add typed error `ProjectInvalid` for an unreadable or schema-invalid `.aistudio/project.yaml`. SPEC §66 lists a minimum set; this extends it.

## D-009 — Error precedence on workflow resolution

Known invalid or duplicate key → `WorkflowInvalid`. Unknown ID → `WorkflowNotFound`. Known ID, missing version → `WorkflowVersionUnavailable` (SPEC §13).

## D-010 — Non-interactive `new`

`aistudio new --workflow <id@version> --name <name> --input <id>=<value>` (repeatable) skips prompts. Missing required values fall back to interactive prompts via `node:readline`; in a non-TTY they fail with a typed error. No prompt library is added.

## D-011 — Config location and overrides

Default config: `~/.config/aistudio/config.yaml`. Env `AISTUDIO_CONFIG` overrides the path (used by tests).
`~` is expanded. Relative paths resolve against the config file's directory. Paths with spaces are supported.

## D-012 — History events

Each event line is JSON with at least `event` and `ts` (ISO-8601 UTC). State is written before history. No file locking in V0.1; concurrent CLI runs on one project are unsupported.

## D-013 — `git init`

`new` runs `git init` via `child_process.execFile` (no shell). If git is missing or fails, the project is still created and the result carries a warning. No automatic commit.

## D-014 — Registry discovery walk

Discovery stops descending once a directory contains `workflow.yaml`, and skips `template/`, `node_modules/` and dot-directories. This keeps template content from being read as manifests.

## D-015 — Workflow removal tests

Removal and duplicate-key tests run against a temporary copy of workflow roots, never by deleting files in the repository.

## D-016 — Folder placeholders

M0 creates only folders that hold real files or are needed by tooling. Core subfolders appear in the milestone that first needs them.

## D-017 — Architecture boundary test

From M0, a unit test scans `src/` and fails if `src/core` imports application/cli, if `src/cli` imports core, or if `src/core` contains domain vocabulary. Cheap, and it enforces SPEC §81 continuously.

## D-018 — Dependencies are added when first used

M0 installs commander, typescript, vitest and @types/node. zod (M2) and yaml (M2/M3) are added in the milestone that first uses them.

## D-019 — Delivery without remote

The repository has no remote. Each milestone ends in one local commit. PRs are deferred until a remote and tooling exist (SPEC §71).

## D-020 — Package manager: pnpm

The project uses pnpm, pinned through `package.json` `packageManager`. `pnpm-lock.yaml` is the only lockfile; do not commit `package-lock.json`.

## D-021 — Additional error codes

Besides SPEC §66 and `ProjectInvalid` (D-008), V0.1 adds `ConfigInvalid` (config exists but is unreadable or schema-invalid, or `projects_root` is missing) and `InputInvalid` (bad project name, malformed or missing bootstrap input, unknown stage argument).
All errors are one `StudioError` class with a typed `code` plus `what` / `why` / `next`.

## D-022 — In-process CLI harness

`runCli(argv, io)` returns an exit code and never calls `process.exit`. `CliIO` injects cwd, env, output, interactive questions and clipboard, so integration tests drive the real CLI in-process. `src/cli/index.ts` only wires `nodeIO()`.
Application use cases are synchronous: V0.1 has only local file I/O and one `git init`.

## D-023 — `new` details

- The project is built in a staging directory inside `projects_root` and renamed into place, so a failure never leaves a partial project. `AI_STATUS.md` is rendered right after the rename and `git init` runs last (D-013).
- `--workflow` takes `id@version`. A bare `id` is accepted only when exactly one valid version is installed; otherwise `InputInvalid` lists the versions.
- `projects_root` must already exist (`ConfigInvalid` otherwise); the studio never creates it.
- A bootstrap artifact contains the input value as given (trimmed) plus a trailing newline.
- Optional bootstrap inputs left empty write no artifact.

## D-024 — Stage Instruction format (V0.2)

A Stage Instruction is Markdown with strict YAML front matter `{ role, objective }`; the body holds rules and guidance.
Expected outputs are **not** written in the instruction: the Prompt Package takes them from the manifest, so they cannot drift.
A stage opts in with `instruction: instructions/<file>.md` (relative to the workflow directory, safe-path checked). A missing or malformed instruction makes the workflow invalid at load time.
`aistudio prompt` on a stage without an instruction returns `InstructionMissing`.
Software instructions exist for the 10 stages listed in SPEC §40 plus `implementation` (D-030); the other stages are done by hand or with the Human's own tools.

## D-025 — Context Builder

A stage's `context` lists the project files to include in its Prompt Package. It defaults to `requires`, and each path must be an output of an earlier stage.
Files are inlined whole; a missing file is shown as "does not exist yet". Nothing outside `context` is ever included.
Approved decisions are listed from `state.approved_gates`, with the gated stages' output paths. Their content is inlined only when those files are also in `context`.

## D-026 — Prompt Package serialization

The Prompt Package is a structured object (Core). `renderPromptPackage` serializes it as Markdown: role, objective, rules, project, approved decisions, context, expected output, stop conditions.
Application returns both the object and the text. `--copy` puts the text on the clipboard through the CLI's injected `copy` (pbcopy / clip / wl-copy / xclip / xsel).

## D-027 — Adding V0.2 metadata to software@0.1.0

`purpose`, `instruction` and `context` were added to `software@0.1.0` in place. The workflow is unreleased, the fields are additive, and stages, transitions, gates and artifacts are unchanged, so existing 0.1.0 projects keep working.
After a release, any change to a workflow's manifest or instructions requires a new version directory.

## D-028 — Walkthrough synchronization (V0.2)

- `workflows/<id>/<version>/walkthrough.yaml` declares `{ schema_version: 1, document, blocks }`. `document` is relative to the repository root and safe-path checked.
- Generated facts sit between `<!-- aistudio:generated:start <id@version> <kind> -->` and `<!-- aistudio:generated:end -->`. The kinds are `lifecycle` (stage chain with gates) and `stage-table` (stage, outputs, gate). Prose outside the markers is never touched.
- `aistudio docs generate|check [--root <dir>]` reads workflows from `<root>/workflows` and needs no user config: it is a maintainer tool for the studio repository.
- `check` fails (exit 1) on stale blocks, missing markers, a missing document, invalid walkthrough metadata, or any invalid manifest. `generate` never creates markers; it prints the markers to add.
- A broken walkthrough.yaml does not make the workflow unusable for projects; it only fails the docs check.
- CI (`.github/workflows/ci.yml`) runs install, build, typecheck, tests and `docs check`. It takes effect once the repository has a GitHub remote.

## D-029 — Experimental workflows and the `new` picker

- A manifest may set `experimental: true` (default `false`). Experimental workflows stay runnable but are listed after the others and labeled "(experimental)" in `aistudio new`. The architecture-test workflows are experimental. Ordering is data-driven; Core never checks workflow IDs.
- `aistudio new` picks the workflow with an arrow-key list (`@inquirer/select`, injected through `CliIO.select`). Without a TTY it requires `--workflow`. Ctrl+C in a prompt exits with code 130 and no error message.
- `@inquirer/select` requires Node 22.13+, so `engines` is now `>=22.13`.

## D-030 — Starters for the implementation stage

- `workflows/software/<version>/starters/<name>/` holds starter projects, one per directory, each described by a `STARTER.md` (technology, platforms, identifiers to rename). The convention is in `starters/README.md`.
- The studio never copies starters. `aistudio new` copies only `template/`, and registry discovery stops at the manifest directory, so `starters/` is never read as workflows.
- The `implementation` stage now has a Stage Instruction. It tells the coding AI to read the approved technology, scan `starters/`, build from a starter whose technology and platforms match (without `.git`, never overwriting `docs/`, `.aistudio/`, `AI_STATUS.md` or `README.md`), or otherwise scaffold with the technology's official tooling, and to record the starter used in `implementation-report.md`. Choosing the starter is AI work driven by an approved artifact; Core still never reads artifact content.
- The Prompt Package now carries the absolute workflow directory, so a local coding AI can open `starters/`. Its generic wording changed to "write each file" (with a fenced-block fallback) and "change only the expected outputs and files the rules allow", because the implementation stage writes source code.
- Starters are reference material, not workflow facts: adding, changing or removing one needs no new workflow version.
- When `STARTER.md` gives a creation command (a starter's own generator), the coding AI must use it into a fresh temporary directory, then move the result into the project without `.git` and without overwriting. First starter: `ios-native` (SwiftUI, iOS 17+), created via its `Scripts/create-project.sh`.
- The instruction and `context` were added to `software@0.1.0` in place, under D-027. No real project is bound to it yet, and stages, transitions, gates and artifacts are unchanged.
- Risk: the coding AI, not the studio, enforces "no `.git`, no overwrite" when copying a starter. The rule is written in both the instruction and `starters/README.md`.

## D-031 — Interactive menu (`aistudio` with no arguments)

- Users found the command sequence hard to remember. Bare `aistudio` in a terminal now shows the project status and an arrow-key menu of the actions that make sense now. Outside a project, it offers to create one. Without a TTY it prints help, so scripts are unaffected.
- The application use case `listProjectActions` decides which actions to offer: `prompt` (only for stages with an instruction), `explain`, `next` (only when the stage's artifacts are present), `approve` (only when a gate is pending) and `status`. They come ordered most useful first, so every interface (CLI menu now, web UI next) offers the same choices.
- Approving from the menu asks for an explicit confirmation naming the outputs to review. The Human Gate stays an explicit decision.
- Unknown words after `aistudio` still report `unknown command`.

## D-032 — Minimal local web UI pulled forward (SPEC §79)

- Users asked for a UI after real CLI use. A minimal version of the V0.6 Web UI is pulled forward as `aistudio ui`. It has a project list, a project page (stage timeline with gates, missing artifacts, inputs and outputs, and buttons for the actions from `listProjectActions`), and a "new project" form.
- It uses only `node:http` and one static page with vanilla JS and no build step, with no server framework and no new dependency (SPEC §80). It calls the same Application Layer use cases as the CLI, and canonical files stay the only source of truth, with no database.
- New layer `src/web`, which may import only `src/application`; the CLI may import it only to launch it. This is enforced by the boundary test.
- Security: binds `127.0.0.1` only, accepts only `Host: 127.0.0.1:<port>` or `localhost:<port>` (blocks DNS rebinding), requires JSON plus the `x-aistudio: 1` header on POST (CSRF, with no CORS answered), caps bodies at 1 MB, sends a restrictive CSP and escapes all rendered text. Project ids must be kebab-case folders directly under `projects_root`.
- Approving in the UI asks for a browser confirmation naming the outputs to review.
- Not included: editing artifacts, run/automation, auth or remote access, multi-user use. Those stay in later versions.

## D-033 — Web UI languages (English, Vietnamese)

- The web UI's own text (headings, buttons, labels, notices, the approval confirmation, status chips) is available in English and Vietnamese, switched with **EN | VI** in the top bar.
- The default is Vietnamese when the browser language starts with `vi`, otherwise English. The choice is remembered per browser in `localStorage` (`aistudio.lang`); if storage is unavailable the page still works. `<html lang>` follows the choice.
- Text lives in `src/web/strings.ts` and is embedded into the page; no dependency, no server change. Tests require identical keys and placeholders in every language.
- Not translated: workflow data (stage names, purposes, bootstrap input labels come from `workflow.yaml`), server error details (`what`/`why`/`next` stay English like the CLI), file paths, codes and `id@version`. The CLI and terminal menu stay English.

## D-034 — Translations carried by workflow manifests

- Workflow-provided text can be translated in the manifest itself through an optional `i18n` map keyed by language tag (`vi`, `pt-BR`, …): workflow `name`/`description`, stage `name`/`purpose`, bootstrap input `label`. Schemas are strict, so unknown fields or malformed tags make the workflow invalid.
- Core only validates the map and passes it through (`ProjectStatus`, `StageExplanation`, `WorkflowSummary`). Interfaces pick the language. The web UI shows the current language's text and falls back to the default text. Core never knows which languages exist, and no interface hard-codes stage ids.
- `software@0.1.0` and both architecture-test workflows ship `vi` translations. This is additive, with stages, gates and artifacts unchanged, so 0.1.0 is edited in place as in D-027 and D-030. A test requires `vi` for every software stage, the workflow and the bootstrap input.
- Server error details stay English (CLI parity). The web UI adds a translated title per error code (`errorTitle.<Code>` in `src/web/strings.ts`, tested to cover every code) in front of the English detail.

## D-035 — Research from public evidence; richer idea capture

- The Human does not survey users before the MVP. The research stages therefore validate from **public evidence**: reviews, communities, trends and existing products. Every market or competitor claim needs a source link or is marked "Needs verification". The riskiest assumptions are tested by the MVP after launch through measurable signals.
- `product-research` and `product-opportunity` instructions now require a fixed section structure. The opportunity scores seven criteria from 1 to 5 (total out of 35) and recommends a first user group, MVP scope and success signals.
- `aistudio new` for `software` asks three optional questions besides the idea: target users (if known), market/country/language, and the Human's constraints. If target users are blank, the research proposes 2–3 candidate groups.
- Core change: bootstrap inputs that share an artifact are written to one file, with a `## <label>` section per answered input; unanswered optional inputs are left out. A lone input still writes its raw value, so existing workflows are unchanged.
- Versioning rule clarified (refines D-027): changes that do not break bound projects (instructions, bootstrap questions, translations, `purpose`/`context`) may be made in place. Changing stages, transitions, gates or required artifacts requires a new workflow version. These changes are of the first kind, so `software@0.1.0` is edited in place.

## D-036 — `software@0.2.0`

- **Order:** Requirements (now gated) → Platform → Technology (gate) → Backend (gate) → UX → Design Brief → Design (gate) → Design Handoff → Architecture → … Platform conventions (iOS HIG, Material, responsive web) and backend implications (sign-in, offline, sync) are known before UX and design, so the design is not redone. There are 17 stages and 8 gates; artifacts are unchanged.
- **`requirements` gate:** the Human locks the MVP scope before any decision or design work builds on it.
- **Measurement:** requirements list the events for each success signal from the opportunity. Architecture, the implementation plan, validation, acceptance and release all carry them, and the release checklist ends with a post-launch measurement plan.
- **Privacy and legal:** requirements state market rules (e.g. Vietnam's Decree 13/2023). Backend, design, implementation and release follow them.
- **Every stage after `idea` has a Stage Instruction**, including the new design, design-handoff, validation (review AI), human-acceptance (test script) and release-ready (platform-specific checklist).
- **Starters never drive decisions:** platform and technology instructions say the existence of a starter must not influence the choice. A missing starter (e.g. web) means the coding AI scaffolds from scratch with official tooling.
- **Versioning:** stage order and a new gate break bound projects, so this is a new version (D-035). `0.1.0` gets `deprecated: true`, a new generic manifest field. A deprecated version still resolves for bound projects and shows "deprecated" in `aistudio status`, `AI_STATUS.md` and the web UI. It is hidden from `aistudio new`, the menu and the web form, and is ignored by bare `--workflow software`. Starters moved to `0.2.0`, so a 0.1.0 project at implementation scaffolds from scratch. Walkthrough metadata moved to 0.2.0, and SPEC §22 and §82 were updated.
- shortcut: starters live in the newest version directory and must be moved on the next version bump; share them across versions if that becomes frequent.

## D-037 — `aistudio migrate`

- Explicit and forward-only. A dry run is the default: it prints from/to, the current stage now and after, the stages kept and the approvals to give again. `--yes` applies it. `--to <version>` picks a target; otherwise the newest non-deprecated version of the same workflow is used.
- **Generic replay, no per-version code:** walking the target's stages in order, a stage stays completed when it was completed before, its outputs still exist, and its gate (if any) was approved. The first stage that fails becomes current, and is `WAITING_FOR_HUMAN` on its gate when its outputs exist and it was finished (or waiting) before. Approvals beyond it are dropped, so each later decision is confirmed again under the new version's rules.
- **Renames:** a version that renames stage or gate ids declares `migration.renamed: { old-id: new-id }` in its manifest. Nothing else needs declaring for added, removed or reordered stages or new gates.
- **Safety:** artifacts are never touched. Only `project.yaml` and `state.yaml` are rewritten, both atomically, and a `WORKFLOW_MIGRATED` history event is appended. "No silent migration" (SPEC §65) still holds: nothing migrates unless the Human runs the command with `--yes`.
- Deprecated projects point to `aistudio migrate` in `aistudio status`, `AI_STATUS.md` and the web UI.

## D-038 — Review fixes: stale actions, orphaned versions

- `advanceWorkflow` and `approveGate` accept the stage the caller is showing. If the project has moved on, they refuse with `TransitionInvalid`, so a double click or a second tab cannot advance twice. The web UI and the terminal menu pass it, and the web UI also locks its buttons while a request runs. Plain CLI commands are unchanged.
- `aistudio migrate` works even when the project's old workflow version is no longer installed. The state is then checked against its schema only, and the migration replays onto the target. The "version unavailable" error now points to `aistudio migrate`.
- A workflow binding mismatch between `project.yaml` and `state.yaml` (e.g. an interrupted migration) names the likely cause and the `git checkout .aistudio/` recovery.
- `migrate` lists as "approve again" only gates the target version still has. Malformed URL encoding gets HTTP 400.

## D-039 — `software@0.3.0`: final `release` gate

- The self-test of 0.2.0 showed a gap. Studio checks only that files exist, so `release-ready` completed the workflow as soon as the AI produced the checklist, before the Human had done any of it.
- 0.3.0 adds a `release` gate on `release-ready` (9 gates). The workflow is `COMPLETED` only after the Human works through the checklist and approves.
- Design and Human Acceptance have the same "AI drafts the file first" pattern, but they were already behind gates (`design-approval`, `human-acceptance`).
- A new gate breaks bound projects, so this is a new version (D-035). 0.2.0 is `deprecated: true`, and projects move with `aistudio migrate` (a 0.2.0 project keeps every stage and approval; one at `release-ready` or completed waits at the new gate). Starters and walkthrough metadata moved to 0.3.0, per the D-036 shortcut.

## D-040 — Software only (2026-11-01, upgrade P0)

- The studio serves software only. There is no shared multi-domain Core; other domains (video, game, …) become separate studios.
- Core may use software vocabulary. The "no domain vocabulary in Core" test is gone; the layering rule `cli → application → core` stays enforced.
- The `architecture-test-game` and `architecture-test-film` workflows and the manifest field `experimental` were removed. Failure isolation (bad manifest, duplicate `id@version`, removed workflow) is still tested with the generic `abc` fixture, next to the repo workflows.
- Multi-version workflows, the registry and `migrate` stay. Manifests still must not name AI providers or platforms.
- Where the earlier sections of SPEC describe a domain-neutral Core and game/film workflows, this decision and [`UPGRADE_PLAN.md`](UPGRADE_PLAN.md) win.

## D-041 — Rename to AI Software Studio, `swstudio` (2026-11-01, upgrade P0)

- Package `ai-software-studio`, bin `swstudio`, project folder `.swstudio/`, config `~/.config/swstudio/config.yaml` or `SWSTUDIO_CONFIG`, web header `x-swstudio`. Studio version 0.4.0; it becomes 1.0.0 when the upgrade is done (after `swstudio run` works, P4/P6). The `1.0.0` in UPGRADE_PLAN is the workflow `software@1.0.0` (P2a), not the studio.
- **No backward compatibility.** The Human removed the old studio from their only live project and re-adds it with the new studio later (P2c `adopt`). So there is no `aistudio` alias, no `.aistudio/` read fallback and no old-config fallback; this replaces the compatibility column of UPGRADE_PLAN §2.
- Earlier decisions keep their original command names (`aistudio …`) as history.

## D-059 — Safe project state (2026-11-01, upgrade P0)

- **Single state root:** inside a linked git worktree, every command maps the current directory to the same place in the main worktree (`git rev-parse --git-common-dir`), so all worktrees share one `.swstudio/`. Worktrees hold code only.
- **Project lock:** `next`, `approve`, `migrate --yes` and `config set --project` take `.swstudio/lock` (O_EXCL create; pid, host, command, started_at). A second command gets `ProjectBusy` (HTTP 409 in the web UI). A lock left by a dead process on the same host is taken over with a notice; a lock from another host is never assumed stale. Read-only commands take no lock.
- **One machine at a time:** `state.yaml` records the `host` that last wrote it. A state-changing command stops with `StateConflict` when that host is another machine and `.swstudio/` has uncommitted changes here. shortcut: host names only; add a per-write revision if two machines ever share a checkout through a sync tool.
- **What goes into git:** `.swstudio/project.yaml`, `state.yaml`, `history.jsonl` and `AI_STATUS.md` are committed. `new` and `migrate --yes` add `.swstudio/lock` to `.gitignore` (later phases add their runtime files to the same list).

## D-060 — Artifact lock and git per stage (2026-11-01, upgrade P0, part of D-048)

- `approve` stores the sha256 of the gated stage's outputs in `state.yaml` (`gate_hashes`). `status`, `AI_STATUS.md`, the menu and the web UI flag an approved gate whose outputs changed as **stale**. A stale gate blocks `next` and approving later gates (`GateStale`).
- Re-approval without `reopen` (which comes in P2b): `swstudio approve <gate>` on a stale gate records the new hashes and appends `GATE_REAPPROVED`; the workflow does not move. The menu and web "Approve" action targets the stale gate first.
- Gates approved without hashes (after `migrate`, which drops them because they belonged to the old version's gates) show as **unverified**, not stale. `approve <gate>` records their hashes.
- `new` runs `git init -b main`, makes the first commit there, and continues on `swstudio/product`. On a `swstudio/…` branch, `next` commits the stage's outputs with the studio files, and `approve` commits and tags `gate/<line>/<gate>-<n>`, where `<line>` is the branch after `swstudio/` and `n` counts approvals of that gate. The studio never commits to any other branch and skips with a notice when there is no repo, when other files have changes, or when `git commit` fails. State is always saved first.

## D-061 — Language, engine requirement, picker (2026-11-01, upgrade P0)

- `language` (`en` or `vi`, default `vi`) in the config, overridden by `language` in `.swstudio/project.yaml`, overridden by `swstudio prompt --lang`. Set it with `swstudio config set language <en|vi> [--project]` or the web **EN | VI** switch, which writes the config so UI and AI language stay one setting. The Prompt Package gets a Language section: reply and write artifacts in that language; never translate paths, commands, code, ids, required headings or EARS keywords.
- Prompt Package stop conditions add: do not run `swstudio approve`, `swstudio reject` or `swstudio reopen`.
- Manifests may declare `requires: swstudio >=x.y`. The registry reports a workflow that needs a newer studio as a clear problem ("upgrade the studio") instead of an invalid manifest. All repo workflows declare `swstudio >=0.4`.
- `new`, the menu and the web form skip the workflow picker when only one non-deprecated workflow exists; `-w` still selects old versions.

## D-062 — Claude layer for projects and Human-only grants (2026-11-01, upgrade P1, refines D-052)

- `new` (before the first commit), `migrate --yes` and `swstudio claude sync` write a project's Claude Code layer: a `SWSTUDIO BEGIN/END` block at the top of `CLAUDE.md` (≤ 40 lines, always-true rules only), `.claude/settings.json`, skill `swstudio-stage`, slash commands `/swstudio-approve`, `/swstudio-reject`, `/swstudio-reopen`, `/swstudio-status`, and `.mcp.json` with Context7. `new` also writes `.env.example`; `.swstudio/grants/`, `.env*` and `!.env.example` join the gitignore list.
- **Merge rules** (`claude sync [--from <starter>] [--check]`): permission arrays are unioned; hook groups are appended per event, identical groups once; other keys keep the existing value; MCP servers are added by name and never replaced; the studio block is replaced in place and text outside it is kept; a starter's `CLAUDE.md` is appended once; a starter's other `.claude/` files are copied only when absent; studio-owned files are overwritten. Re-running changes nothing. The web UI shows the config status with a Sync button.
- **Approve is not denied in settings.** A deny rule would also block the call the Human granted, and hooks cannot override deny. Instead:
  1. Settings deny Edit/Write under `.swstudio/`, any Bash command mentioning `.swstudio/grants`, `swstudio hook`, writes under `~/.claude/projects/` (transcripts) and reading `.env`.
  2. The `UserPromptSubmit` hook turns a Human-typed `/swstudio-<action> <target>` into `.swstudio/grants/<action>-<target>.json` (session id, transcript path, the prompt, the gate's output hashes, a nonce, 30-minute lifetime).
  3. The `PreToolUse` hook (filtered with `if: "Bash(*swstudio approve*)"` and likewise for reject/reopen) denies the call without a valid grant and allows it with one. It fails closed.
  4. `swstudio approve` itself checks when `CLAUDECODE` is set (Claude Code's Bash tool): the grant must match the gate, the current output hashes and `CLAUDE_CODE_SESSION_ID`, and the command must appear in a Human message of the grant's transcript (tool results do not count). It deletes the grant after acting: one grant, one approval. Without `CLAUDECODE` (the Human's own terminal, a web server the Human started) no grant is needed. The web API returns 403 `HumanOnly` when the server runs inside Claude Code.
- Limits, verified in tests only against fixtures: whether `UserPromptSubmit` sees a slash command as typed, and the transcript format, still need a check in a real session; an agent that unsets `CLAUDECODE` and calls `node …/dist/cli/index.js approve` avoids layers 3–4 and is left to the deny rules and the P4 sandbox. History records every approval (layer 4).
- Hooks are `swstudio hook <event>` (Node, about 50–100 ms per call); `SessionStart` injects a one-line status. `swstudio work [--desktop|--terminal]` opens `claude://code/new?q=…&folder=…` (prefilled, the Human presses send) or runs `claude` in the project; the menu and web offer both on stages with a Stage Instruction. `implementation.md` (software@0.3.0) calls `claude sync --from` after copying a starter.

## D-063 — Setup, doctor and the minimum Claude Code version (2026-11-01, upgrade P1)

- `swstudio setup [--projects-root <folder>]` creates `~/.config/swstudio/config.yaml` when missing (workflow root: the studio's bundled `workflows/`), never changes an existing one, then runs doctor and prints the optional phone-setup steps (UPGRADE_PLAN §7.1).
- `swstudio doctor` (and the web Doctor page) checks: config, `swstudio` on PATH (the hooks call it), Claude Code ≥ the minimum, git identity, `gh auth`, and the project's Claude config. Errors fail the command; warnings do not.
- Minimum Claude Code version: **2.1.85**, the first with the hook `if` filter. Raise it when a phase uses a newer feature.
- Permission mode in the generated settings: `acceptEdits` (mode `work`). `headless` and `auto` modes and the sandbox come with P4.

## D-064 — `software@1.0.0`: spec-driven formats (2026-11-01, upgrade P2a-1)

- New version `software@1.0.0` (21 stages, 10 gates, UPGRADE_PLAN §4); `0.3.0` is `deprecated: true`. Starters and the walkthrough metadata moved to `1.0.0` (as in D-036). The studio is `0.5.0` and the manifest requires `swstudio >=0.5`.
- **Living spec (D-057):** spec stages write to `docs/spec/` (`requirements.md`, `platform.md`, `technology.md`, `backend.md`, `ux.md`, `user-flows.md`, `design/tokens.json` in W3C DTCG, `design/components.md`, `design/design-reference.yaml`, `design/handoff.md`, `architecture.md`, `threat-model.md`, `constitution.md`, `commands.yaml`). Process records stay in `docs/product/`, `docs/design/`, `docs/execution/` (`tasks.md`, reports) and `docs/decisions/`.
- **Formats:** REQ/SEC ids in EARS form with a Languages section (requirements); STRIDE threat model, constitution, test strategy, environments, feature flags and observability (architecture); `commands.yaml` is the only source of test/lint/build/run/package commands; `tasks.md` uses `T001 [P] [REQ-…]` lines (format borrowed from GitHub Spec Kit, MIT) with acceptance tests per task, written failing first (TDD, as in Superpowers, MIT). Nothing is copied from either project.
- **Decision summary:** every artifact starts with `## Decision summary` (≤ 30 lines). The Context Builder embeds only that section of a context file that has one, marks it, and the AI reads the full file when needed; files without one are embedded whole as before. Each gated stage's instruction also asks for `docs/decisions/ADR-<gate>.md`. ADRs are not declared outputs, so they are not gate-hashed.
- **Optional stage without branching:** `demand-validation` always has its artifact; it may record **Skipped** with the reason. `post-launch-review` is the last stage, after the `release` gate; the reminder that starts it comes in P2a-2.
- **Migration, still generic** (extends D-037). The manifest `migration` block adds:
  - `inserted`: new stages (no gate allowed) the project is already past are recorded as completed and reported as skipped, so the project is not sent back;
  - `moved`: `old path: new path`. `migrate --yes` renames each file whose source exists and target does not. It never overwrites and never edits content: the only change to D-037's "artifacts are never touched";
  - `backfill`: `{stage, path, contains?, task}` for content the new formats need. Only items of stages the project already completed are written to `state.yaml` (`backfill`, with the stage's gate). An item is pending while its file is missing or lacks `contains`. `status`, `AI_STATUS.md`, the web UI and the Prompt Package ("Migration backfill (do this first)") show pending items. A moved or backfilled output does not make a kept stage incomplete.
  - Approvals carry over and show as unverified until approved again (D-060); the Human re-approves the gates whose files the backfill changed. Tested: a `0.3.0` project at `implementation` migrates to `1.0.0`, stays at `implementation` with all seven approvals, and its `next` waits for `tasks.md` and `commands.yaml`.
- Tests now allow 30 s each (`vitest.config.ts`): lifecycle tests make one git commit per stage and exceeded 5 s under a parallel run.

## D-065 — Traceability, starter contract v2, design adapters, post-launch reminder (2026-11-04, upgrade P2a-2)

- **`swstudio check trace`** reads the two files the manifest names under the new optional `trace` block (`software@1.0.0`: `docs/spec/requirements.md`, `docs/execution/tasks.md`), so Core holds no workflow paths. Core (`src/core/trace/`) is a pure text check on the formats of D-064: every `REQ-nnn` or `SEC-nnn` in the requirements has a task line (`- [ ] T001 … [REQ-…]`) and a `TEST REQ-nnn-x` case in `tasks.md`, and no task or test names an id the requirements lack. Exit code 1 on a gap; `--json` for CI. It checks the plan, not the code: the validation reviewer still checks that each test case exists in the code under its id. The web project page shows the same table (`GET /api/projects/<id>/trace`) once both files exist.
- **Starter contract v2:** `STARTER.md` adds `## Commands` (one `yaml` block shaped like `commands.yaml`), `## Design tokens` (files generated from `tokens.json`), `## CI` and `## Acceptance channel`. Flutter and iOS follow it and use the `1.0.0` paths; a test checks the sections and the commands block. No `run` key: both starters' run commands are interactive. Starters are reference material (not workflow facts), so this needs no new workflow version.
- **Design provider** is a setting, `design_provider: claude-design | manual`, in the config or `project.yaml` (project wins), set with `swstudio config set design-provider <value> [--project]`. It has **no default** (AGENTS: never assume a design provider): the design brief proposes one and the Human confirms it. The Prompt Package names it, or says it is not chosen. `figma` waits until a project needs it.
- **Adapters are skills** written by `claude sync`: `swstudio-design-claude` (Design System and Design artifacts, comments through `ArtifactComments`, export to `docs/spec/design/`) and `swstudio-design-manual` (the Human brings the files; the AI checks them). The repo files stay the source of truth.
- **Post-launch reminder:** the studio cannot create a Claude Code scheduled task by itself. So the `post-launch-review` instruction says: if the review date in the release checklist has not come yet, create a one-time reminder (skill `swstudio-post-launch-reminder`, after the Human's yes) and stop. The trigger is workflow data, so no gate id is hard-coded in the studio.

## D-066 — Gate integrity and review: check artifacts, reject, reopen (2026-11-04, upgrade P2b)

- **Content rules are workflow data.** A stage may declare `checks: {<output path>: {summary_max_lines, ids, min_links}}`. Core (`src/core/artifacts/checks.ts`) checks them as text: the first `## ` section is `## Decision summary` with 1..N non-empty lines; every `<PREFIX>-…` token is `<PREFIX>-nnn` and at least one exists; at least N distinct http(s) links. `next` and `approve` (also approving again) refuse with the new `ArtifactInvalid`; `swstudio check artifacts` lists the problems of every completed and current stage, and `status`, `AI_STATUS.md` and the web page show the current stage's. Only `## Decision summary` is checked as a heading: other section titles are written in the project language. `software@1.0.0` declares the rules in place (summary ≤ 30 on every Markdown artifact that the instructions start with one, REQ/SEC ids in the requirements, REQ ids in `tasks.md`, three links in the research); no stage, gate or artifact changed, so no new version (D-035).
- **`swstudio reject <gate> --reason`** (Human-only, grant `reject` with the gate outputs' hashes): only the pending gate; the stage returns to `READY` and `state.yaml` keeps `rejections: {gate: reason}` until that gate is approved. The Prompt Package adds "Rejected by the Human (revise first)" with the reason; `status` suggests revising. History: `GATE_REJECTED`.
- **`swstudio reopen <stage>`** (Human-only, grant `reopen`): only a completed stage. It and every later stage become not completed, and their gates are removed from `approved_gates` and `gate_hashes`, so each is passed again with `next` and `approve` on the way forward. That is how D-048's "mark later gates for re-approval" works without a new state. History (`STAGE_REOPENED` with the gates) keeps the earlier approvals; tags keep counting (`…-2`).
- **Gate review:** `swstudio review [gate]` and the web review screen (opened by the Approve button) show each output's Decision summary and its Open questions or Assumptions sections (English or Vietnamese titles), the gate's `checklist` (new optional manifest field with `i18n`), content problems, and `git diff` from the gate's latest approval tag (cut at 200 000 characters). Approve takes an optional note (`approve --note`, stored on `GATE_APPROVED`); reject needs a reason. The CLAUDE.md block and `swstudio-stage` skill post `swstudio review` at a gate; `review` is allowed in the generated settings.
- Not done then: instruction evals (came with D-098) and reject/reopen in the interactive menu (came with D-100).

## D-067 — Changes after release, hotfix, eject (2026-11-04, upgrade P2c-1)

- **P2c is split** like P2a: P2c-1 is the change engine and `eject`; P2c-2 is `adopt`.
- **One state per change.** `.swstudio/changes/<id>/change.yaml` (title, profile, exact workflow, base release tag) and `state.yaml` next to it; the product keeps `project.yaml` and `state.yaml`. History is one file; change events carry `change: <id>`. A change is active until its workflow completes; one at a time. Project commands act on the active change, else on the product; the global `--product` option (and `ctx.line` in the application layer) picks the product. The web acts on the same line and shows the change list.
- **Workflow kinds and the `changes` block.** `kind: change` workflows are never offered or accepted by `new`. A product manifest names `changes.after_gate` (software: `release`) and a change workflow per profile (`feature` and `small`: `software-change@1.0.0`, `hotfix`: `software-hotfix@1.0.0`). No workflow id is in the code.
- **Path variables.** Change manifests write to `docs/changes/{change}/…`; the engine binds `{change}` when it opens a change (`bindPathVariables`, also in `checks` and `trace`). A change workflow's `context` may name the product's files (its living spec) without an earlier stage producing them.
- **Branch and base.** `change new` needs the product's `after_gate` approved, no active change and a clean tree. It creates `ch-NNN` (next after any change folder or `swstudio/ch-*` branch) on branch `swstudio/<id>` from the newest `gate/*/<after_gate>-*` tag, so its approval tags count per change (`gate/ch-001/release-1`). Merging a change branch back is the Human's (a pull request).
- **Close is part of release** (changed from UPGRADE_PLAN P2c). The release stage merges `spec-delta/` into `docs/spec/` before the gate, and is the last stage: approving it completes the change in the tagged commit. With a separate close stage after the tag, the next change, branched from that tag, would see the previous change still open and miss its spec merge.
- **Optional steps without branching:** `quick-research`, `technical-delta`, `design-delta` and `architecture-delta` always run; at `change-scope` the Human decides which do real work, and the others record **Skipped** with the reason (their gates are still approved, quickly). The *small* profile uses the same workflow with more steps skipped.
- **`swstudio eject [--yes]`**: dry run by default; refused inside Claude Code; needs `.swstudio/` committed. Removes `.swstudio/`, `AI_STATUS.md` and the studio-owned skills and commands, and reverses the merges (`removeSettings`, `removeMcp`, `removeClaudeBlock`): only entries equal to the studio's are removed, so the project's own settings, hooks, servers and text stay. `.gitignore` lines stay. Nothing is committed.
- Not done in P2c-1 then: hotfix pre-emption, the backlog (both D-101) and `change` actions in the interactive menu (D-100).

## D-068 — Adopt an existing repository (2026-11-04, upgrade P2c-2)

- **`swstudio adopt [path]`**, dry run by default; `--yes --released yes|no [--users yes|no] [--goal …] [--name …]` applies. Refuses a folder that is already a project, and applying needs a git repository with a clean tree. It works on branch `swstudio/adopt` and never touches code. It writes `.swstudio/` (bound to the one installed `kind: adopt` workflow, with the answers in `project.yaml` as `adopted`), `docs/adopt/scan.json`, `docs/adopt/answers.md`, `AI_STATUS.md` and the `.gitignore` lines, then commits.
- **Scan, no tokens**: stack markers, platforms, test folders, CI files, docs, Claude config, two levels deep, sorted, so a re-run gives the same result. `gitleaks` and `osv-scanner` run when they are on PATH (else "not installed"). Only file, line, rule and commit of a secret are kept; gitleaks' own report, which holds the value, is deleted. Case **B** (studio-style `docs/product|technical|design`, or an old `.aistudio/`), **C** (own docs) or **D** (code only).
- **Case A dropped.** No migration from `.aistudio/` (D-041); such a repository comes in as case B. Studio-style docs are renamed with the target workflow's `migration.moved`: data, not code.
- **Claude config is not written** by adopt; the result lists what `claude sync` would write, and `--finish` reminds the Human to run it.
- **`software-adopt@1.0.0`**: one stage, `baseline` (the AI writes the as-built spec into `docs/spec/`, `docs/changes/backlog.md` and `docs/adopt/baseline.md` with the security baseline), gated by `adopt-baseline`. Its manifest's `adopts` names `software@1.0.0` and the entry stages (`released: post-launch-review`, `unreleased: implementation-plan`). Change and adopt workflows may name context files no stage of theirs writes.
- **`swstudio adopt --finish [--entry <stage>]`**: after the gate, rebinds `project.yaml` to the product workflow. Stages before the entry become completed and `adopted_stages` (new state field), their gates approved. `gateIntegrity` skips adopted gates: they rest on the `adopt-baseline` approval, so they are neither stale nor unverified. History: `PROJECT_ADOPTED`, `STAGE_ADOPTED`, `ADOPTION_FINISHED`. Missing inputs of the entry stage are reported, not refused.
- **Released products** enter `software@1.0.0` at `post-launch-review` with `release` adopted, so they continue with `software-change` through `change new` (changed from UPGRADE_PLAN, which bound `software-change` directly). No release tag exists, so the first change starts from the current commit, with a notice.
- **Web**: *Adopt an existing repository…* scans and adopts folders directly under `projects_root` with id-like names only (no arbitrary paths); a *Finish adoption* button once the baseline is approved.
- Not done then: one agent per module and token budgets for large repositories (case D) waited for P3/P4; they came with D-104.

## D-069 — The agent team (2026-11-04, upgrade P3)

- **Nine agents**, ids in Core (`src/core/agents`, software vocabulary per D-040): `researcher`, `product`, `architect`, `designer`, `implementer`, `reviewer`, `qa`, `security-auditor`, `release-engineer`, all `model: opus` (D-044). A stage names its owner with `agent:` (schema-checked); every stage of the four software workflows has one except `idea`, which is the Human's.
- **Generated, studio-owned files**: `.claude/agents/swstudio-<id>.md` (written by `new`, `migrate`, `claude sync`; removed by `eject`). Frontmatter checked against the current Claude Code docs on 2026-11-04: `name`, `description` (short, one line), `model`, `tools`, `mcpServers`, `hooks`. Bodies hold the detailed rules, loaded only when the agent runs. Prompt Package (`Agent:` line), `explain` and the web stage view show the owner and model.
- **Write scopes are enforced by a hook**, not by wording: each scoped agent's own frontmatter has a `PreToolUse` hook on `Edit|Write|MultiEdit|NotebookEdit` running `swstudio hook write-scope <id>`. It resolves the path against the project root and denies writes outside the agent's globs (`*` within a segment, `**` across), outside the project, for unknown agents or unreadable input: fail closed. `implementer` and `release-engineer` have no file limit (they work in the code; the release engineer is told never to publish). Limit: writes through Bash are not covered until the P4 sandbox. The researcher has no Bash.
- **Reviewer independence**: fresh context, read-only for code (it writes only review reports), and a two-pass prompt: spec first (task, REQ/SEC, acceptance tests, scope), then code quality.
- **MCP per agent**: `architect` and `implementer` reference `context7` (already in `.mcp.json`); `qa` gets Playwright inline, pinned to `@playwright/mcp@0.0.83` (not `@latest`). No platform MCPs yet.
- **Coordinator**: skill `swstudio-run`, the interactive session itself. It dispatches each stage to its agent with the Prompt Package, runs each task through the implementer and the reviewer (fresh context per task, at most two fix rounds), runs `check artifacts` / `check trace` and `next`, stops at every gate and never approves, rejects or reopens. The CLAUDE.md block points to it.
- Not done: a `doctor` warning when the coordinator is not on Opus (the CLI cannot see the session's model).

## D-070 — Deterministic checks (2026-11-04, upgrade P5, partly)

- **`swstudio check [--json] [--no-commands]`** runs every check and writes `.swstudio/checks/latest.json` (gitignored, per machine), which validation and the security audit quote: the AI writes only the judgement. Exit code 1 when a check fails or errors; warnings and skipped checks do not fail. `check trace` and `check artifacts` stay as subcommands. The CLI now uses positional options (`check trace --json` belongs to `trace`; the global `--product` goes before the command).
- **Commands run only once approved.** The product manifest's new `spec_files.commands` names `commands.yaml`. `check` runs its `test` and `lint` commands (`/bin/sh -c`, project root, 30 min timeout, last 30 output lines kept) only when the gate whose stage outputs that file is approved and not stale; otherwise it is skipped with the reason. An edit after approval cannot smuggle in a command. `build` is left to the reviewer.
- **Scanners**: `gitleaks` and `osv-scanner` run when installed, sharing the adopt code (`scanners.ts`); `doctor` warns when they are missing and prints `brew install …`. Nothing is downloaded.
- **Pure checks in Core** (`src/core/checks`): `contrast` takes every `…on-<role>` / `…<role>` color pair of the DTCG tokens (aliases resolved, hex or sRGB components) and fails below 4.5:1. `token-drift` lists color literals (`#rgb`, `#rrggbb[aa]`, `0xAARRGGBB`) in code that the tokens do not define, skipping tests and files marked generated from `tokens.json`; it is advisory (warn), and spacing and radii are not checked (too ambiguous without a per-stack parser). `l10n` fails on keys one locale of a group has and another lacks (ARB, `.lproj/*.strings`, JSON in `locales/`, `i18n/`, `lang/`, `translations/`).
- **Weekly starters scan** (`.github/workflows/starters-scan.yml`): `osv-scanner` pinned to v2.7.0 over every starter, plus the Flutter minimum-SDK pin; findings open an issue.
- **Web**: *Run checks* on the project page, with the result table and missing tools.
- **Not done**, left for P4 and real projects: accessibility and performance audits, visual diff, release automation, build distribution, a generated project CI with the Claude Code GitHub Action, and unused translation keys.

## D-071 — Automation: workflows, headless run, task progress (2026-11-04, upgrade P4)

- **Generated workflows** (checked against Claude Code 2.1.312: `export const meta`, globals `agent()`, `phase()`, `args`; `agent(prompt, {agentType, model, isolation, schema, label, phase})`; top-level `return`): `.claude/workflows/swstudio-stage.js` (one agent call for a document stage, args `{agent, prompt}`) and `swstudio-implement.js` (args from `swstudio tasks --json`). The implement workflow runs tasks in plan order, neighbouring `[P]` tasks `concurrency` at a time. Each round is an implementer in its own worktree on branch `swstudio/task-<line>-<id>`, then a reviewer in a worktree with a JSON schema (`pass`, `findings`); at most `maxRounds` (3). A blocked task stops the run. The other planned scripts (research, validate, security audit) are covered by `swstudio-stage` with their agent; `/deep-research` stays available.
- **Integrity without a stored hash**: the studio knows the expected content of its workflows, so `run` refuses a missing or edited one ("run `swstudio claude sync`"). Settings allow exactly `Workflow(swstudio-stage)` and `Workflow(swstudio-implement)` and set `workflowSizeGuideline: small`.
- **Task progress in `.swstudio/tasks.yaml`** (per change: `.swstudio/changes/<id>/tasks.yaml`), committed with the stage. `tasks.md` is gate-locked, so ticking its boxes would make `implementation-plan` stale. `swstudio tasks [--json]` and `tasks set <id> <status> [--branch] [--rounds] [--note]`. The coordinator merges a done task's branch into the integration branch `swstudio/<line>`; only the Human merges that into the base branch.
- **`swstudio run [--until] [--max-stages]`, headless**: one `claude -p` per stage (`--output-format json --permission-mode acceptEdits --max-budget-usd <run.max_budget_usd>`), with the prompt "use skill swstudio-run for exactly one stage". The sandbox is passed with `--settings`, only for these runs:
  - shell writes limited to the project and the build caches; `.swstudio/grants` write-denied; `~/.ssh`, `~/.aws` and `~/.gnupg` read-denied;
  - network limited to GitHub and the package registries of the `commands.yaml` platforms (plus `run.allowed_domains`);
  - `failIfUnavailable`, no unsandboxed retry.
  It stops at a gate, a stale gate, a stage without an agent, `--until`, `NEEDS_INPUT: …` in the agent's answer, a stage that did not move, or an error. Each stage run is recorded as `AGENT_RUN` (session id, cost) for the P6 ledger. A macOS notification goes out at the end (`SWSTUDIO_NO_NOTIFY=1` silences it). One run per project: `.swstudio/run.json` with the pid (gitignored); `run --stop` stops it.
- **Changed from the plan**: no new `WAITING_FOR_INPUT` status. A question stops the run and is reported; the Human answers in `work` or `auto`. Not using the project lock across a run, since the agents' own `swstudio next` needs it. The sandbox is not forced on interactive `auto` sessions (project settings would also bind `work`); enable it there with `/sandbox`. Config `run` (`max_budget_usd` 5, `max_fix_rounds` 3, `concurrency` 2, `allowed_domains`) lives in the user config only.
- **`run --desktop`** opens Desktop prefilled with "Use skill `swstudio-run`…"; **`swstudio remote`** runs `claude remote-control --spawn worktree --name <project>` in the project.
- **Web**: *Run in Claude Desktop*, *Run headless…* (asks to confirm, starts `swstudio run` detached with `.swstudio/run.log`), *Stop* while a run is going. Still 127.0.0.1 only with the Host and header checks.
- **Testing without tokens (D5)**: a stub `claude` on PATH (tests) logs its arguments and either writes the stage's outputs and runs `swstudio next`, or answers `NEEDS_INPUT`.
- **Not verified here** (needs the Human's machine and real sessions): workflows launched under `claude -p` by the allow rule, the sandbox with the iOS and Flutter starters, Remote Control from the phone, native push.

## D-072 — Token ledger and budgets (2026-11-04, upgrade P6)

- **Source of truth: Claude Code's own usage records.**
  - What is read: every `.jsonl` under `~/.claude/projects/<encoded root>` and `<encoded root>--…` (`CLAUDE_CONFIG_DIR` respected). That covers the project's sessions and the worktrees inside it, so `work`, `auto`, headless runs and workflow agents are all counted. The encoding turns every non-alphanumeric character into `-`.
  - What counts: each `assistant` message with `message.usage` counts once per `message.id`, since a transcript repeats a message for every content block.
  - Attribution: a message goes to the stage current at its timestamp, the latest `STAGE_ENTERED` before it in `history.jsonl` (per line: product or change). Messages before the project's first stage are reported as unattributed.
  - Nothing is copied into history except the headless runs' `AGENT_RUN` (session, tokens, the reported dollars), so a report can always be rebuilt from the transcripts.
- **Tokens = input + output + cache writes** (what the model processed fresh); cache reads are listed apart and do not count toward budgets.
- **Budgets** (user config `budget`): `tokens_per_stage` (default 2,000,000) is checked by `swstudio run` before each stage against the ledger, so tokens spent in `work` count too; `tokens_per_run` (default 6,000,000) against the run's own `claude -p` usage. Over budget stops the run with the reason. `run.max_budget_usd` (D-071) still caps each `claude -p` call.
- **Money only on an API key**: `budget.billing: api` shows dollars (the headless runs' `total_cost_usd`); the default `subscription` shows tokens only, also in `run`'s output.
- `swstudio cost [--json]` and *Cost* on the web project page.
- Not done: the share of the plan's usage limits (Claude Code does not expose it locally), cost per task (workflow agents are not tied to task ids in the transcripts), and the optional multi-project dashboard.

## D-073 — Learnings across projects (2026-11-04, upgrade P7)

- **One file, `learnings.md` next to the user config** (`~/.config/swstudio/learnings.md` by default), shared by every project of this studio. It is Markdown for the Human, with a fixed entry shape: `## L-001 <title>` and the lines `- tags:`, `- status: proposed|accepted`, `- from: <project> (<stage>), <date>`, then the text (at most 600 characters). The Human may edit it freely; the parser reads only that shape.
- **The AI proposes, the Human accepts.** `swstudio learnings add --title --tags --text` (allowed in the generated settings) writes a *proposed* lesson. `learnings accept <id>` and `learnings remove <id>` are refused inside Claude Code (`HumanOnly`), like `eject`: an accepted lesson enters every later prompt, so a lesson copied from fetched content could otherwise persist an injection. The web page offers the same, under the web's usual rule (refused when the server runs inside Claude Code).
- **Into prompts, summaries only**: the Prompt Package adds *Lessons from earlier projects* with the accepted lessons whose tags match the stage id, its agent, or `all`, newest first, at most ten, each on one line, never overriding the project's approved decisions. A missing or broken file never blocks a prompt.
- **Who proposes**: the `post-launch-review` retrospective, the change `release` stage and the hotfix `release` stage propose at most three lessons that would change how a future project is done (no project facts, no secrets).
- CLI: `swstudio learnings [--accepted]`, `add`, `accept`, `remove`; web: *Learnings* page linked from the project list.

## D-074 — Activity data layer (2026-11-04, upgrade P8a)

- **P8 is split** like P2a and P2c: P8a (this one) is the data layer the 3D view needs and the 2D page already uses; P8b–P8d (office, characters, gate ritual, Building view) follow in their own PRs.
- **Source: a `PostToolUse` hook** in the generated settings, `swstudio hook post-tool-use` with `async: true` and a 5-second timeout, so it never holds Claude Code up. It applies to the main session and to subagents (the agent is taken from the hook input's `agent_type` when Claude Code sends it).
- **What is recorded** in `.swstudio/activity.jsonl` (gitignored, runtime only, never state): time, session id, agent, tool, and one short target. The target is a project-relative path for file tools, the command line for Bash, the agent type for subagent calls, the pattern for searches, the host only for URLs. Never file contents, prompts or tool output. Every target passes a redaction filter (key=value pairs with secret-looking names, bearer tokens, common key prefixes, long letter-and-digit runs) and is cut to 120 characters. Over 1 MB the file keeps its last 2,000 lines.
- **Read side**: `swstudio activity [-n] [--since] [--json]`; web `GET /api/projects/<id>/activity?since=&limit=` (the replay API) and `GET /api/projects/<id>/events`, a read-only server-sent-event stream (`activity` with new events, `state` when state or history changed). The server polls the files every 500 ms, so bursts arrive as one message. Per project rather than the plan's single `/api/events`, since every page shows one project.
- **2D page**: an *Activity* card on the project page, live; a `state` event reloads the page unless the Human is typing.
- Not verified in a real session: that subagent hook inputs carry `agent_type`, and the hook's cost per tool call.

## D-075 — 3D Studio view: the office (2026-11-04, upgrade P8b)

- **What**: `#/p/<id>/3d` in `swstudio ui` (button *3D view* on the project page; 2D stays the default). An isometric office built in code from the mockup agreed on 2026-11-04: departments clockwise in workflow order around the Director's office and the Review Room, the lounge and reception in front. Read-only and token-free.
- **Data**: `GET /api/projects/<id>/studio` returns a `StudioView` built in the Application Layer from state, the task list, the run marker and the last ten minutes of `activity.jsonl`: the current stage's agent (working, waiting or idle), agents seen in the activity log, one implementer seat per task in progress or blocked, finished agents, what needs the Human (pending gate, stale gates, a rejection, blocked tasks), and document counts. The 3D page refetches it when the event stream (D-074) reports activity or a state change.
- **Zones are keyed by agent role**, not by stage id, so Core and the view hold no workflow-specific ids. Zone names appear only on hover (outline and tooltip) and in the *?* legend, shown automatically the first time.
- **Staff**: the Director (the Human) at the desk; the secretary stands beside the Director with a bubble when something needs the Human (clicking it, or an item of the *Needs you* panel, opens the 2D project page where approve and reject live), otherwise waits by the door; the receptionist at reception. Agents work at their zone's desks; finished and idle ones rest in the lounge. Tags: needs-you first, then working, then ✓; a lower tag moves up or hides instead of overlapping, and never covers the title bar.
- **Artifacts as documents**: the inbox tray holds one sheet per output of the pending gate; the locked cabinet one binder per approved gate, red for a stale one; the Review Room TV names the pending gate.
- **Code**: `web3d/studio.js` (plain ES module) and `web3d/vendor/my-office/` (rig and furniture adapted from my-office, MIT; notice in `THIRD_PARTY_NOTICES.md`). Characters are posed once and baked to one skinned mesh per material kind (rigid skinning); static scenery merges per material kind; contact shadows are one instanced mesh. Measured on the demo project: 97 draw calls.
- **Changed from the plan**: no build step. The page declares an import map; the server serves `/3d/*.js` from `web3d/` and `/3d/three/{build,examples}/…` from the installed `three` package (pinned, 0.186.1), `.js` only, no other paths. CSP gains `script-src 'self'`. The 2D/3D choice is a link, not the `ui.view` setting.
- **Not done in P8b** (left for P8c/P8d or later): walking and animated poses (the scene is static and renders only on change, hover, zoom or turn), LOD and the 8,000-triangle character budget (about 735k triangles per frame on the demo), quality levels and the frame-budget tiers, the laptop with the logo on the Director's desk, design-system decor from `tokens.json`, customisation, pinch zoom, and fitting the whole floor on a phone-width screen.

## D-076 — 3D Studio view: gate ritual, clock lighting, replay, photo (2026-11-04, upgrade P8c)

- **Gate ritual**: while a gate waits, the stage's agent sits in the Review Room with its documents and the TV shows the gate and the first lines of its Decision summary (`StudioView.gateSummary`, from `reviewGate`). After approval the agent is back at its desk; after a rejection it is at its desk with a "revising" tag whose tooltip is the reason. Shown as states, not walked: the scene stays static.
- **Clock lighting**: local time sets the light (day 7–18, dusk 18–20 and 6–7, night otherwise): sky and city in the windows, hemisphere and sun colour, exposure. At night, agents that are idle or done go home (not drawn). The backdrop follows the UI theme (`prefers-color-scheme`). The scene re-checks the phase every five minutes and redraws on a theme change.
- **Replay**: `GET /api/projects/<id>/replay?date=YYYY-MM-DD` returns one local day of the line (product or change): its tool events, its studio events (stage entered, gate pending, approved, rejected with the reason), the stage at the start of the day and the stage → agent map; `days` lists the last 30 days with data. *Replay* in the 3D view opens a bar with the day, play at ×10 / ×60 / ×120, a time slider, *Back to live*, and one lane per agent (tool events as ticks, studio events as amber lines, the current time in red). The scene shows the stage, gate state and agents active in the ten minutes before the replay time, and rebuilds only when that changes. Live updates wait while replaying.
- **Photo**: *Photo* saves the canvas as a PNG up to 3840 px wide (the HTML labels are not in it).
- **Changed from the plan**: no GIF export, and no live walking (an agent walking to report, the lift, subagents arriving); both need the animation loop that P8b left out.

## D-077 — Building view, customisation, design-system decor (2026-11-04, upgrade P8d)

- **Floors**: `building.yaml` next to the user config (like `learnings.md`) keeps one floor per project: number, project id, name, creation time. A project not yet listed gets the next floor on top (oldest first by its first history record); numbers never change. A project no longer found under `projects_root` (ejected, moved or deleted) leaves a **vacant** floor. Reading the building (`swstudio building`, `GET /api/building`) registers new projects, so it writes this file: studio bookkeeping, never project state.
- **Forgetting a floor** is the Human's: `swstudio project forget <id>` asks once (`--yes` skips) and is refused inside Claude Code; the web asks to type the project's name back and posts it as `confirm`. Only a vacant floor can go; other floors keep their numbers; nothing on disk is touched.
- **Floor state**: blocked (a blocked task), needs the Human (any other attention item), working (agents seen working or a run going), released (a change is active or the product is complete), idle, vacant. Each floor shows it with a coloured band, a beacon (needs the Human or blocked), a green flag (released), warm ceiling lights while agents work, dark when vacant, and one seated figure per working agent. The lift car waits at the topmost working floor.
- **3D**: `#/building` (*Building* link on the project list and in the office's top bar); a dollhouse tower with the shared lobby (reception, studio sign); one label per floor on the left (click: the office of that project, or the remove dialog for a vacant floor); *Needs you* across all projects on the right. Refreshed every ten seconds. Only one office is loaded at a time.
- **Customisation**: config `studio3d` with `director`, `secretary`, `receptionist` and `agents.<role>`, each with optional `name`, `skin`, `shirt`, `pants`, `hair` (`#RRGGBB`) and `style` (`plain`, `ponytail`, `bob`, `spiky`, `curly`, `bun`). Agent names replace the role on their tags. Display only; edited in the config file.
- **Design-system decor (D-054)**: when the project's `spec_files.tokens` file exists, its colour tokens named like *primary* and *accent* / *secondary* (else the first two colours) paint the reception counter, a logo wall with the project's name, and the lounge cushions; defaults before that.
- **Not done then**: collapsing idle floors, the lift riding, and a settings form for `studio3d` (all three came with D-102); agent looks in the Building view (figures only) stay.

## D-078 — macOS app shell in Swift, not Tauri (2026-11-04, upgrade P9)

- **Changed from D-058**: the shell is one Swift file (`macos/StudioApp.swift`, AppKit + WKWebView) compiled with `swiftc` from Xcode or the Command Line Tools, instead of Tauri. The Human's Mac has Xcode but no Rust toolchain, and Tauri would need rustup and its crates downloaded first; on macOS Tauri renders with the same system WKWebView. The result is about 150 KB, has no dependencies, and keeps D-058's rules: no second UI, local only, ad-hoc signed, no Developer ID or notarization.
- **`swstudio app build [--out]`** writes `AI Software Studio.app` (default `dist/app/` in the studio), compiles through `xcrun --sdk macosx swiftc` for macOS 13 or later, and signs with `codesign --force --sign -`. Info.plist carries the node binary, the built CLI, the shell `PATH` and `SWSTUDIO_CONFIG` of the build, because a GUI app gets no shell environment; moving node or the studio means rebuilding. `doctor` checks for `swiftc` on macOS (a warning: only this command needs it).
- **What the app does**: starts `swstudio ui --port 0 --no-open` (still 127.0.0.1, same Host and header checks), reads the chosen URL from its output and shows the page; stops the server when quitting; closing the window keeps it in the menu bar. The menu-bar item shows `◆ n` for what waits for the Human across all projects (from `GET /api/building` every 15 seconds), each item opening its project; a macOS notification goes out for each item that is new since the last poll (not for those already waiting at launch); clicking it opens the project. *Open at Login* uses `SMAppService` and explains what to do when macOS refuses it for an ad-hoc signed app. The web page's confirm and prompt dialogs, downloads (the 3D photo goes to ~/Downloads) and copy/paste work; links to other hosts open in the default browser. Server errors go to `~/Library/Logs/swstudio-app.log`.
- **Changed from the plan**: the menu bar polls the building summary instead of `/api/events` (one request covers every project); no global shortcut and no app icon yet.
- **Tests** cover the build command with a stub runner; the shell was built, launched and quit on the Human's Mac (server started on a free port, the web view connected, the server stopped with the app). A screenshot of the window was not possible without screen-recording permission.

## D-079 — Web UI parity (2026-11-04, after P9)

- **Test**: `tests/unit/web-parity.test.ts` lists every CLI command that has an action and requires it either in a web table (with the route check it relies on in `server.ts`) or in a short exception list with a reason. A new command fails the test until it is placed.
- **Added to the web** to close the gaps: *Tasks* (the task list with a status select per task, `GET/POST /api/projects/<id>/tasks`, same as `tasks` / `tasks set`); *Migrate…* (shows the dry-run plan, applies after confirmation, `GET/POST …/migrate`); a *Design provider* select per project (`POST …/settings`) and `POST /api/settings` for the global value; *Remote Control* (copies the `claude remote-control …` command, built by the new `remoteSession` in the Application Layer, which the CLI now uses too).
- **Exceptions**: `ui` (starts the web UI), `setup` (creates the config the web UI needs to start), `docs generate|check` (repository maintenance), `app build` (needs the local Swift toolchain), `hook` (called by Claude Code).

## D-080 — Findings from real Claude Code sessions (2026-11-04, Claude Code 2.1.312)

Checked with `claude -p` (Haiku for the main session, the studio's Opus agents where named; about $0.13 in all) on throwaway projects:

- **Verified**: the `SessionStart` hook's status reaches the session; the `PreToolUse` guard denies `swstudio approve` without a grant ("no grant exists"); `/swstudio-approve <gate>` typed as the prompt records a grant through `UserPromptSubmit`, the guard then allows exactly one approve, the gate is tagged and the grant is deleted; the async `PostToolUse` hook writes `activity.jsonl`, and subagent calls carry `agent_type: "swstudio-<id>"`.
- **Bug fixed: agent write scopes did not apply.** The `PreToolUse` hook in each agent's frontmatter (D-069) never ran: `swstudio-researcher` wrote `docs/spec/`. Project-settings hooks do run for subagent tool calls and receive `agent_type`, so the write-scope check moved there (`swstudio hook write-scope`, matcher `Edit|Write|MultiEdit|NotebookEdit`); it limits only the studio's agents (main session and other agents pass), and unreadable hook input still fails closed. The frontmatter hook is gone. Re-checked in a real session: the researcher's write to `docs/spec/` was denied with the scope message.
- **Untrusted folders**: Claude Code ignores a project's `permissions.allow` until that exact folder is trusted in its trust dialog (a trusted parent folder does not count), but it honours rules passed with `--settings`. So `swstudio run` puts the studio's allow and deny rules into the `--settings` file it already passes for the sandbox, and headless runs work in a folder nobody opened interactively. (A first version refused untrusted folders instead; dropped, it also wrongly counted parent folders.)
- **A real `swstudio run` (product-research on Opus, three attempts, $1.71 in all)** found two more problems, both fixed in the `--settings` file the run passes:
  - every `WebSearch` and `WebFetch` of the researcher was refused (nobody to ask in `-p`): the run now allows both;
  - `swstudio next` failed with EPERM on `.swstudio/lock`: the sandbox write-denies `.swstudio/` (it merges the `Edit(**/.swstudio/**)` deny rule), which is right for agents' shell commands but not for `swstudio` itself. The run now lists `swstudio *` in `sandbox.excludedCommands`; since Claude Code keeps a call sandboxed when any part of it does not match, the CLAUDE.md block tells agents to run each `swstudio` command on its own (the agent had piped it through `grep`).
  After both fixes the stage ran end to end: web research with 28 sources, `swstudio check artifacts`, `swstudio next`, a stage commit, and the run stopped at `--max-stages`.
- **Saved workflows were not available**: in `claude -p` sessions on this account (also in a trusted folder) there is no Workflow tool, and `/swstudio-implement` is not offered; dynamic workflows are off (on Pro the Human turns them on in `/config`; the studio does not change it). The coordinator skill already fell back to plain subagents for document stages; it now has the same fallback for implementation stages: one task at a time, the implementer through the Agent tool with `isolation: "worktree"` (Claude Code creates the worktree from the integration branch checkout; a `git worktree add` by the agent failed in the sandbox, which will not write `.claude/`, `.mcp.json` or `.swstudio/` into a new checkout), then the reviewer from `git diff`, up to `maxRounds`.
- **Implementation loop verified** on a one-task trial project ($0.94 over two attempts): test first, implementation, commit on `swstudio/task-product-T001`, two-pass review passed, `git merge --no-ff` into `swstudio/product`, `swstudio check`, `swstudio tasks set T001 done`; the result ran correctly. Claude Code leaves the agent's worktree and its `worktree-agent-…` branch in place; removing them is the Human's.
- **Saved workflow verified** after the Human turned dynamic workflows on (Claude Code 2.1.318): `Run /swstudio-implement with args {…}` in `claude -p` started the Workflow tool by name, with the run's `--settings` (the `Workflow(swstudio-implement)` allow rule): implementer and reviewer, T001 done in one round on `swstudio/task-product-T001` ($0.68), tests passing. The workflow's worktree (`.claude/worktrees/wf_…`) and its `worktree-wf_…` branch also stay behind.
- **Still unverified**: Remote Control from the phone and native push.

## D-081 — Office looks (2026-11-04, Human feedback)

- No dimming of zones not reached yet: every room shows as it is, with or without people (the dark overlay looked bad).
- The receptionist stands behind the counter facing the entrance, ready to greet.
- Women in the office (secretary, receptionist, agents with long hair) wear their hair long and loose (rig style `long`: a curtain down the back past the shoulders and two locks framing the face) and use a feminine variant of the rig (`fem`): narrower shoulders and waist, lipstick, longer lashes, finer brows, heels. Kept in an office register; women agents wear a fitted blouse and trousers, since a skirt would pass through the chair when seated. `studio3d` looks accept `style: long`.
- Zoom goes closer (minimum half-height 2.5 instead of 4.5) so faces can be seen.

## D-082 — App shell for a project, answers to agents' questions (2026-11-04, UI PR A)

- **Why**: the Human compared the web UI with the agreed mockup and with my-office: the office looked right, but the monitoring frame around it was missing.
- **Shell**: a project opens in one frame for 2D and 3D (`#/p/<id>`, `#/p/<id>/3d`):
  - top bar: project and workflow, stage with gates passed, a "n need you" pill, the stage's token budget bar (dollars only on an API key), 2D/3D, Building/Floor, language;
  - left: projects (from the building) with state and stage, the gates as a segmented bar with the next gate, and the agent team (every stage agent in order, plus agents seen at work, with task, what they do and state: working, waiting for you, done, idle, not reached);
  - centre: the stage page (2D) or the office (3D), whose own title and side panel are hidden in the frame;
  - right: *Needs attention* cards and *Live activity* in words ("researcher edits research.md", "main session runs swstudio check artifacts"), never contents.
  - Below 1000 px the sides become tabs (Office, Agents, Activity, Needs you).
- **Data**: `StudioView` gains `root`, `workflow`, `gates` (approved, total, next), `budget` (stage tokens from the ledger, limit, dollars on `billing: api`), `team`, `locked` (files under approved gates) and a `question` attention item.
- **Answering an agent**: when a headless stage stops with `NEEDS_INPUT`, its `AGENT_RUN` records the question. `swstudio run --answer "<text>"` resumes that same session (`claude --resume <session> -p "The Human answers your question: …"`) inside the normal run (run marker, budgets, sandbox) and goes on; refused when no question is open or the answer is empty. The web's *Answer* posts to `POST /api/projects/<id>/answer`, which starts it in the background; *Open session* copies `claude --resume <session>` for a terminal.
- Left for UI PR B: the bottom toolbar (follow an agent, zoom buttons, replay under the scene), desk screens by activity, printed page on commit, red notice on a failing check, the agent drawer, graphics quality and the list mode.

## D-083 — The UI follows the agreed mockup (2026-11-04, UI PR B1)

The Human's mockup (dark dashboard around the office) is now the reference for the project UI; this replaces the 3D page of D-075 and refines D-082.

- **One frame, three centre views**: 2D (`#/p/<id>`), Floor (`#/p/<id>/3d`) and Building (`#/p/<id>/building`) switch only the centre; the top bar, the left and the right stay. Clicking a floor in the Building opens that project's Floor in the same frame. The standalone `#/building` page stays for the project list.
- **Theme**: Light, Dark (the mockup's palette) or System, per browser (☀ ◐ ☾ in the top bar and the header); the 3D backdrop follows it.
- **Budget stays in tokens** (D-072): the bar shows the stage's fresh tokens against `budget.tokens_per_stage`; no dollars on a subscription. The mockup's dollar figure is not used.
- **Building is named "Toà nhà" / "Building"** (not "Campus"): the view is the one tower of D-055.
- **Left**: project cards with an "auto" badge while a headless run goes, "n tasks running" or "resting", and the workflow version when it is an old one; the gates as a ten-segment bar with "n/N approved · next: X"; *Agent team · Opus* with a line under each name: what a working agent does ("Edits list_page.dart"), "Waiting for you: …", "Done · design approved", "Done · research.md locked", "Idle · waiting for validation", "Not reached yet".
- **Right**: *Needs attention* in amber: an agent's question ("implementer asks ?", *Answer* opens the answer box, *Open session*), gates to review; *Next gate: X — after Y* with the phone's `/swstudio-approve X`; in the Building, what needs you in every project. *Live activity* merges tool events with studio events (`GET /api/projects/<id>/feed`): "You approved X", "stage done", "agent asks you", the last check run ("osv-scanner ✓ · gitleaks ✓"), task progress ("T-003 done · branch").
- **Office**: the camera fits the whole floor with a small margin (the cut edges made it look askew); legend chips (working, needs you, done · resting, not reached); the Review Room chip (gate under review or next gate, and artifacts locked); numbered discs on the floor and the *KHU VỰC* panel (closable, remembered per browser) instead of the pop-up legend; tags as dark pills with a state dot ("T-004 · list_page.dart", "You · Director", the secretary's line), a ✓ badge over done agents and a ? badge over waiting ones; a bottom toolbar: Floor · Building · Follow agent (the camera moves from one working agent to the next, then back), zoom − 100% + (a factor of the fitted view), replay of today (⏮, slider, ⏭ back to live, *Replay today* at ×60) and ⋯ for the photo. The day picker, speed choice and lanes of D-076 are dropped from the office; replay always shows today.
- **Building**: fitted the same way, with room on the left for the floor labels.
- A GET answered after the Human moved to another page is now dropped, so a late answer cannot draw over the new page.
- Left for UI PR B2: the 2D board (stage card with a tools menu, agent cards and drawer, task board, stage strip and artifacts).

## D-084 — The 2D board (2026-11-04, UI PR B2)

- **What 2D is**: the centre of the frame in 2D is a board, in the spirit of my-office's list mode but for a studio project:
  - *Current stage*: name, status, purpose and agent; inputs and expected outputs with ✓/✗; the stage's main actions (next, review and approve, prompt…); every other tool (Claude config and work sessions, headless and Desktop runs, checks, cost, tasks, Remote Control, migrate, design provider, changes and eject) folded under *Tools*.
  - *Agent team*: one card per member with its line (as on the left) and its last three steps; a card opens the **agent drawer**.
  - *Tasks* (once the task list exists): four columns, To do · In progress · Done · Blocked, each card with its refs, rounds, branch and note, and a status menu (same as `swstudio tasks set`).
  - *Stages*: a strip of every stage with its gate (◆ approved, waiting, stale) and ↺ to reopen a completed one.
  - *Artifacts under approved gates*: 🔒 locked, ⚠ changed since the approval; the traceability table below.
- **Agent drawer**, shared with the office (a click on a working or waiting agent's tag): the agent's line, stage, the stage's tokens, its last headless session with *Open session*, and its recent steps.
- **Data**: `StudioView.team[].session` (the role's last `AGENT_RUN` session in the line) and `StudioView.artifacts` (files under approved gates, with their gate and whether they are stale).
- The board refreshes from the frame's data; when the stage or its status moved (an agent ran `swstudio next`), the stage card reloads unless the Human is typing.

## D-085 — Anime characters from Journey to the West (2026-11-04, Human's choice)

- **Replaces the chibi rig** (D-055 "stylised chibi", D-081 looks): the Human asked for anime-style people cast from Journey to the West. The novel (16th century) is in the public domain; the designs are the studio's own, from the characters' classic attributes (no copy of a film, series or game design, and no character from a copyrighted anime).
- **Cast**: the Director (you) is Đường Tăng (five-leaf crown, red-gold kasaya); implementer Tôn Ngộ Không (golden band, monkey face, tiger-skin skirt; several tasks show several clones); qa Trư Bát Giới; security-auditor Sa Tăng (red beard, beads); reviewer Bạch Long (white robe, dragon crown); researcher Thổ Địa; architect Long Vương; release-engineer Na Tra (red sash ring); designer Hằng Nga; product Thiết Phiến Công Chúa; secretary and receptionist are fairy maidens with long loose hair and a skirt with a side slit. `studio3d` overrides still set names and colours.
- **Built in code** (`web3d/people/anime.js`, the studio's own code): adult anime proportions (about 6 heads, 1.65–1.75 m, so they fit the real-size desks and chairs), toon shading in three bands and a thin dark outline (an inverted copy of each baked mesh), faces drawn on a texture (large eyes with gradient irises and highlights, lashes, brows, mouth) with an expression per state: focused while working, worried while waiting for you, smiling otherwise. Our own two-bone IK poses them: typing at a desk, holding a tablet, thinking with a hand at the chin, drinking coffee, standing, and greeting with folded hands at reception. Each character is still baked to one skinned mesh per material kind; the office measured 83 draw calls and 527k triangles (was 97 and 735k).
- **The rig adapted from my-office is removed** (`vendor/my-office/chibi-rig.js`); the furniture adaptation stays, with its notice.
- **Cast page** `#/cast` (link *Characters* on the project list): every character side by side, up close.
- **Always readable**: toon materials take no light from the office's environment map, so at dusk and night (D-076) the characters went nearly black. They now add a fixed share of their own colour and take no cast shadows.
- Not done: a closer level of detail for faces when zoomed far out. (Motion and walking came with D-090.)

## D-086 — The cast becomes an imperial court (2026-11-04, Human's choice)

- **Replaces the Journey to the West cast** of D-085; the rig, toon shading, outline, faces, poses and the "always readable" fix of D-085 stay. The Human asked: "I am the Emperor, the others are officials and court ladies".
- **Cast**: Director (you) Hoàng Thượng — yellow dragon robe with roundels and a wave hem, the flat crown with bead strings (miện); secretary Nữ quan and receptionist Cung nữ — court ladies with a half-up bun and pins, long hair, long skirt with a side slit; designer Nữ quan Hoạ sư; product Thừa tướng; researcher Hàn lâm học sĩ (scholar's cap); architect Công bộ Thượng thư; implementer Quan Công bộ; reviewer Ngự sử; qa Đại Lý Tự khanh; security-auditor Cẩm Y Vệ (guard's hat, sword); release-engineer Lễ bộ Thị lang. Officials wear the black gauze hat with wings (ô sa), a robe in their own colour with a crossed collar, a rank square on the chest (bổ tử) and a jade belt.
- **Generic court dress** drawn by the studio from common historical attributes, not any film's or series' designs. An unknown role gets a plain official.
- The unused Journey to the West pieces (kasaya, tiger skin, beads, sash) are removed.

## D-087 — The office becomes a palace hall; quarter-turn views (2026-11-04, Human's choice, UI PR C1)

- **Palace hall** (`web3d/palace.js`, the studio's own code) for the court cast of D-086: plaster walls between red lacquer columns on stone bases with a red beam and a gold band, windows with a wooden lattice onto a garden (sky by time of day, mountains, palace roofs, a pine), terracotta tile floor, patterned carpets per department, wooden lattice partitions (papered for the guards' room), standing red lanterns that glow at night, a folding screen by the lounge.
- **Furniture**: writing desks (án thư) with armchairs for the agents; the Emperor's red-and-gold desk with the seal and the throne; memorials (yellow booklets) stacked by the number of documents waiting; open shelves of approved scrolls (red when changed since approval); long tables in the Review Room and the Architecture Room (with the plan of the works); lacquered boxes on the testers' table; a weapon rack and bronze-bound chests for security; a gong at the release desk; platform benches and a tea table in the lounge; a round table with porcelain stools; bonsai, bamboo, a lotus jar and an incense burner. Seats keep 0.45 m and desks 0.75 m, so the poses of D-085 fit unchanged.
- **Scrolls instead of screens**: each desk shows an open scroll whose drawing follows the work kind (writing, seals, a painting for design); the Emperor's scroll is a yellow edict while something waits. The review TV becomes a gold-framed red board with the same text.
- **Quarter-turn views**: the old free orbit (±0.6 rad) left the camera at odd angles and broke the isometric look. Now a drag turns the view freely and, on release, it glides (0.25 s) to a quarter turn: the next one in the drag's direction once the drag passes about 17°, otherwise back. ↺ ↻ turn it 90°. Each outer wall is built tall (with windows) and low; the camera shows the tall ones at the back and the low ones in front, so no wall hides the floor from any side.
- **Reception**: the floating logo wall is removed; the project's name is on a red-and-gold plaque at the front of the counter, underlined in the project's accent colour.
- **No numbers on the floor**: the department discs are removed; the *Khu vực* panel lists the names, and hovering a room shows its name.
- Measured at night with the gate demo: 72 draw calls, 93k triangles.
- **Building view as a palace tower** (D-077 changed): a stone court with steps and bronze burners; the gate hall with a red-and-gold "AI SOFTWARE STUDIO" plaque and the court lady at reception; one hall per project (tiles, red columns, lattice windows onto the garden, writing desks, a platform bench, a scroll cabinet, hanging lanterns that glow brighter where agents work and stay dark in a vacant hall); tiled eaves with upturned corners between floors, whose outer edge carries the floor's state colour; a two-tier hip roof with a gold finial; red corner columns. The glass lift becomes a great lantern hanging beside the hall where agents work. The far-away agents wear an official's winged hat. Drag turns the tower like the office (quarter turns, walls in front drawn low); the floor labels stay on the tower's left from every side.

## D-088 — Theme styles for the 3D views: Palace and Office (2026-11-04, Human's choice)

- **Two styles of the same office**: *Hoàng cung* (palace, D-087, the default) and *Văn phòng* (the modern office of P8b–C1 and its glass tower, with the furniture adapted from my-office restored). Each style is a module (`web3d/styles/palace.js`, `web3d/styles/office.js`) with the same interface: its outer wall and window, the view through the windows, the floor's furniture (returning the seats, the lounge and the Review Room chairs), and the tower's ground, hall, deck, far figure and top. `studio.js` and `building.js` keep everything else: walls built tall and low per side, people, labels, turning, replay.
- **Same places in both styles**: seats, lounge spots and meeting chairs are at the same coordinates, so the agents' poses and the gate ritual do not depend on the style. Both styles keep the C1 fixes (the project's name on the reception counter, no floor numbers, quarter turns with the front walls drawn low).
- **Choice**: a style box in the project frame's top bar while a 3D view is open; the choice is kept per browser (like the theme, D-083); without one, `studio3d.style` in the config (`palace` or `office`), else the palace. Changing it redraws the open view.
- **Words follow the style**: a style may override any 3D text with a key `s3d.<style>.<key>`; the palace renames the zones (Hàn Lâm Viện, Hoạ Viện, Bộ Công, Công Bộ Ty, Đại Lý Tự, Cẩm Y Vệ, Bộ Lễ, Ngự thư phòng và Điện nghị sự, Trà đình và Cổng cung), the Review Room (Điện nghị sự), the gate board (tấu chương), the Director (Hoàng Thượng), the secretary's line and the building's title (Hoàng thành · n điện). The agents' tags now show a job title per role (`s3d.role.*`: Chuyên viên nghiên cứu, Lập trình viên…; palace: Hàn lâm học sĩ, Quan Công bộ…) instead of the role id, unless a task or a configured name is shown.
- The people follow the style too: see D-089.

## D-089 — A modern cast for the Office style (2026-11-04, Human's choice)

- **One cast per style** (`CASTS` in `web3d/people/anime.js`): the palace keeps the court of D-086; the office gets modern staff on the same rig, proportions, toon shading and poses. Director (Giám đốc): dark suit, white shirt, red tie. Secretary (Thư ký): white blouse, pencil skirt, long hair. Receptionist (Lễ tân): teal blazer uniform with a scarf, pencil skirt, ponytail, badge. Agents: researcher (light-blue shirt, glasses), product (blazer, bob), architect (grey sweater, glasses), designer (mustard sweater, bob), developer (hoodie), reviewer (navy shirt, glasses), QA (green shirt, ponytail), security (black suit), release (teal shirt); all agents wear a badge on a lanyard.
- **New dress pieces**: suit and blazer (shirt and tie in the V, lapels, buttons), hoodie (hood, pocket, strings), knee-length pencil skirt, lanyard badge, glasses (no outline shell, so thin frames stay thin), and bob and ponytail hair. The court's crossed collar is drawn only on court dress.
- **Where it shows**: the office, the receptionist in the tower, and the *Characters* page, which has the style box too. A role a style does not list gets the style's fallback (a developer in the office, a works official in the palace). `studio3d` names and colours still apply in both styles.

## D-090 — The office comes alive: motion, the secretary's company, walking (2026-11-05, Human's choice)

- **Motion every frame**: after the bake the joints are bones (`toBones`), and small moves are added on top of each pose: everyone breathes; typing hands and a nodding head, a swipe on the tablet, a tilted head while thinking, a sip of coffee in the lounge, the receptionist's bow, someone idle looking around. About 30 frames a second, none while the tab is hidden, and none at all when the system asks for reduced motion.
- **The secretary keeps the Director company** while nothing waits for you, in every style: a round of waiting at her place, kneading your shoulder and neck from the chair's back corner (a throne's back is taller than a seated man's shoulders, so from behind her arms went through it), pouring tea into your cup, fanning you, and dancing in front of the desk, walking between them by the free strip east of the desk; the Director smiles while she does. Teapot and fan follow the style (blue-and-white porcelain and a round red silk fan in the palace; a white pot and a folding paper fan in the office); the fan is about 0.4–0.5 m across so it reads from the office's distance.
- **The Emperor writes**: in the palace the Director holds a brush over the memorial on his desk and writes, the other hand holding it flat (`directorAnim` per style); in the office he types. Props are kept out of the bake on the hand's bone so they can come and go.
- **When something waits for you** she walks over with the tablet and stands at your desk with the bubble; when it is handled she walks back and starts the round again.
- **Agents walk**: when an agent's place changes between two drawings (to the Review Room at a gate, back to the desk after it, from the lounge to work), it walks there along a corridor round the Director's office and the Review Room and through the doors of the rooms with walls, then sits down. Walks survive the redraws the activity stream causes.
- Not done then: walking in the Building view, avoiding furniture in the open zones, the bow after a decision; the last two and some life in the tower came with D-099.

## D-091 — A guard at the entrance (2026-11-05, Human's choice)

- **Who**: a staff part `guard` in each style's cast. Palace: *Thị vệ*, dressed as the court's soldiers: a red tunic with a crossed collar and yellow border, the round badge with 勇 (brave) on the chest, a yellow sash, white leg wraps, and the small flat lacquered hat (nón dấu) with a brass spike and a red tassel over a black head-wrap, carrying a long spear (thương, 2.3 m, red tassel below the blade; a sabre at first, changed at the Human's review) (a first draft in European-looking armour and helmet was replaced at the Human's review); distinct from the Cẩm Y Vệ (security-auditor), who wears an official's robe and hat. Office: *Bảo vệ*, a navy uniform with gold epaulettes, a radio on the chest, a peaked cap with a badge, and a black baton.
- **What he does**: in the office he paces outside the door on a porch (stone at the palace, paving at the office), past both sides of the doorway, at a guard's pace with his weapon held as on watch, and stops at each end to look out of the door (the baton taps). He stays at night. In the Building view he stands on watch outside the gate; on the *Characters* page he joins the staff (13 people per style).
- The weapon is a prop kept out of the bake (D-090) and held upright: blade planted before him at court, baton down at his side in the office.

## D-092 — Review in the 3D office; the review meeting; life at court (2026-11-05, Human's choice)

- **Review without leaving 3D**: in the 3D view, *Xem và duyệt* (in Cần chú ý, and the secretary's bubble) opens the gate review in a drawer over the office instead of going to the 2D page: file summaries, open questions, checklist, the diff since the last approval, a note, *Approve* and *Reject* with a reason. The form is the project page's (`reviewHtml`, `wireReview`) and posts to the same API, so approval stays the Human's. After a decision the drawer says so and closes.
- **The review meeting**: while the drawer is open the camera frames the Review Room in the part the drawer leaves free; you walk from your desk through the corridor to a new head-of-table chair (a gold armchair at court, a leather chair in the office) and read the papers; the secretary follows and stands beside you; the stage's agent stands at the gate board and presents, pointing at it and turning to you. When the gate is decided, or the drawer closes, everyone walks back.
- **Life at court**: the palace's officials write with a brush on the scroll at their desk instead of typing; at court a tablet is a scroll (officials reading, the court lady bringing what waits). The incense burner smokes: soft puffs rise, spread and fade. The palace guard carries a long spear; after two rounds of pacing he dozes at the door (head dropping, eyes closed, a "Zzz"), jolts awake, looks round and goes on. The office guard dozes too.

## D-093 — Unused translation keys; spacing and radius drift (2026-11-05, P5 remainder)

- **`l10n-unused`** (advisory `warn`): keys a locale group defines that no code uses. Flutter ARB keys count as used when a Dart file has `.key` (the generated getter); Apple `.strings` and JSON locale keys when some code file has the key as a quoted literal. Generated localisation code (`app_localizations*.dart`, `*.g.dart`) and tests are not counted as uses. Advisory because keys built at run time (`t("menu." + id)`) look unused.
- **`token-drift` now covers spacing and radii** besides colours, when `tokens.json` defines a scale for them (tokens under `spacing`/`space`/`gap`/`padding`/`margin`/`inset`, and `radius`/`radii`/`corner`/`rounded`; `px`, `rem` at 16 px, or DTCG `{ value, unit }`). Literals found per stack: Flutter `EdgeInsets…(…)`, `SizedBox(height|width: …)`, `BorderRadius.circular`/`Radius.circular`; SwiftUI `.padding(…)`, `spacing:`, `cornerRadius`; CSS `padding`/`margin`/`gap`/`border-radius` in px; JS style objects `padding`/`margin`/`gap`/`…Radius`. 0 and 1 are ignored (hairlines). Each file's entry lists `colors`, `spacing` and `radius` not in the tokens. Still advisory.

## D-094 — Cost per task, the plan's usage limits, the multi-project dashboard, the coordinator's model (2026-11-05, P6 and P3 remainder)

- **Cost per task**: Claude Code records the git branch of every message; implementation tasks run on `swstudio/task-<line>-<id>` (D-071), so `swstudio cost` (CLI, JSON, web) adds a task table: fresh tokens and sessions of the messages sent on each task's branch, whatever the stage.
- **The plan's usage limits**: Claude Code passes `rate_limits` (5-hour and 7-day used percentage and reset time, Pro/Max/Ultra only) to the status line and nowhere else. `swstudio statusline` reads that input, keeps the last numbers in `limits.json` next to the studio config, and prints a short line (model, context, 5h, 7d); with `--then "<command>"` it shows the Human's own status line instead. The studio never changes the Human's Claude settings: `doctor` (`plan-limits`, warn) says how to set it. `cost`, the dashboard and the cost panel show the last reported numbers and when.
- **Multi-project dashboard** (B3): `#/dashboard` and `GET /api/dashboard`: each project's line, stage (position, status), what waits for the Human (gates, questions, blocked tasks), the stage's tokens against its budget, and the project's tokens; projects that wait for the Human first. Read-only.
- **Coordinator model** (P3): `doctor` (`coordinator-model`, warn) shows the model of the latest answer in the project's own transcripts (not its worktrees, where the stage agents run) and warns when it is not Opus.

## D-095 — Accessibility and performance checks (2026-11-05, P5 remainder)

- **Commands, not tools in the studio**: `docs/spec/commands.yaml` may give each platform an `a11y` and a `perf` command (approved at `architecture` like the others). `swstudio check` runs them with `$SWSTUDIO_CHECK_OUT` set to `.swstudio/checks/<kind>-<platform>.json`, and judges the JSON they write. The studio adds no browser, axe or Lighthouse dependency: each stack measures with its own tools.
- **Accessibility** (`a11y:<platform>`): an axe-core report (one or many) or `{ "violations": [{ "id", "impact", "nodes" }] }`. Critical or serious findings fail; moderate and minor ones warn.
- **Performance** (`perf:<platform>`): a Lighthouse report (mapped to `lcp_ms`, `cls`, `tbt_ms`, `fcp_ms`, `si_ms`, `performance_score`) or `{ "metrics": { "<name>": <number> } }`, checked against `budgets.<platform>` in `commands.yaml`: `<metric>: max`, `<metric>_min: floor`; a budget the report does not cover counts as missed. Without budgets the numbers are shown as a warning.
- **Where the numbers come from**: `requirements` now asks for measurable performance requirements, `architecture` turns each into a budget, `validation` quotes the check's numbers. The Flutter and iOS starters document how to write both commands (Flutter's accessibility guidelines and size/startup reports; iOS `performAccessibilityAudit` and `XCTApplicationLaunchMetric`).
- Not done: running a web app in a browser for the studio (a web starter would bring its own `npx lighthouse`/axe commands).

## D-096 — Visual diff against the design (2026-11-05, P5 remainder)

- **`screens` command** in `commands.yaml` per platform: it saves screenshots of the real app (Simulator, emulator, browser), named like the design images (`<screen>-<state>.png`), into the folder `$SWSTUDIO_CHECK_OUT` (`.swstudio/checks/screens-<platform>/`). The starters document how (XCUITest screenshots, Flutter `integration_test` `takeScreenshot`).
- **Score**: `swstudio check` reads both PNGs with its own small decoder (8-bit, not interlaced; no image library), reduces each to a 48-column grid of average colors at the design's aspect, and counts cells whose colors differ by more than 10%. The score is the share of alike cells. Device size and scale do not count; a different aspect is noted.
- **Advisory** (`visual:<platform>`): a screen under 90% alike, or without a screenshot, warns; nothing fails, as the plan asked, until the score proves accurate. `validation` looks at the screens under 90% and lists the visible mismatches.

## D-097 — Release preparation, build distribution, the project's CI (2026-11-05, P5 remainder)

- **`swstudio release prepare`** (CLI, web *Release*): the next version from the conventional commits since the last tag (breaking → major, `feat` → minor, else patch; or `--bump`), the next build number, written to the stack's version files (the app's `pubspec.yaml`, not each package's; `.xcconfig` `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION`; the root `package.json`), and a CHANGELOG.md section (breaking changes, features, fixes, other; merges and chores left out). `--dry-run` previews. It commits, tags, builds and submits nothing: the release-engineer quotes it, the Human commits and tags.
- **`swstudio release distribute <platform>`**: runs the approved `distribute` command of `commands.yaml` (TestFlight, Play internal testing, a preview URL) for `human-acceptance`. It sends a build out, so it is the Human's: refused inside Claude Code (HumanOnly), allowed in the Human's terminal and on the web with a confirmation. The starters document the commands (`xcrun altool`, `fastlane pilot`/`supply`).
- **`swstudio ci generate`**: `.github/workflows/swstudio-checks.yml` (one job per platform with `test` and `lint` on a fitting runner, Flutter or Node setup when the project uses them, gitleaks, osv-scanner) and `swstudio-review.yml` (the Claude Code GitHub Action reviewing each pull request in two passes, with the `CLAUDE_CODE_OAUTH_TOKEN` secret the Human adds). Only from approved commands; a file without the generated mark is the Human's and is left alone. The starters' own CI stays.

## D-098 — Instruction evals (2026-11-05, P2b remainder)

- **Cases** live in the workflow folder, `evals/<case>.yaml` (`software@1.0.0` ships `product-research` and `requirements`): the stage, the bootstrap inputs, the earlier stages' files it needs, and what the written files must satisfy: the stage's own artifact rules (`checks: workflow`), `contains`, `not_contains`, `matches` (regular expressions), `max_lines`. Graded deterministically, no model judges a model.
- **`swstudio eval [case|stage]`**: each run makes a throwaway project in a temporary folder with its own config (never under your projects root, removed afterwards), records the earlier stages as done, writes the case's files, and runs one headless `claude -p` with the stage's Prompt Package in the run sandbox under `--max-budget-usd` (`--case-usd`, default $1); the agent is told not to advance or ask. `--runs N` repeats a case to see how stable an instruction is; `--total-usd` (default $5) stops starting runs once spent. Without `--yes` it only lists what it would run and the most it could cost.
- The studio's own tests use a stub `claude` (D5), so CI never spends tokens; real runs are the maintainer's call. Not on the web (it spends tokens on throwaway projects, a maintainer's tool).

## D-099 — 3D polish: walking round the furniture, a bow after the decision, a living tower (2026-11-05)

- **Round the furniture**: a seated agent first steps back from its desk (0.7 m behind the chair, where the aisle is) and last steps up to the new one, so walks no longer cut through desks; the corridor and doors of D-090 do the rest.
- **The bow**: when the gate is decided and an agent leaves the Review Room, it first bows to you (1.4 s) where it stood, then walks back.
- **The tower lives a little**: in the Building view the receptionist bows now and then, the guard looks round, and the far agents bob at their desks (each far figure is kept out of the merge so it can move). Same 30 fps loop as the office, paused while hidden, off with reduced motion.

## D-100 — The interactive menu offers every Human decision (2026-11-05, P2b and P2c-1 remainder)

- Bare `swstudio` in a terminal now also offers: **reject the pending gate** (asks for the reason the AI revises from; an empty answer cancels), **reopen a finished stage** (pick it, then confirm: later stages and their gates are reopened too), and, once the product is released, **open a change** (title, then feature, small or hotfix) and **list changes**. Each goes through the same application functions as the commands, so the Human-only guard (D-052) applies unchanged.

## D-101 — Hotfix pre-emption, the change backlog, resuming a paused change (2026-11-05, P2c-1 remainder)

- **Pre-emption**: `change new --profile hotfix` may start while a feature or small change runs (one hotfix at a time). It branches from the newest release tag as every change does; the running change waits on its own branch, and a `CHANGE_PAUSED` event records who paused it. Where both are present, the newest open hotfix is the active change, else the oldest open change.
- **Resume**: `swstudio change resume [id]` (CLI, web), after the hotfix's release: switches to the paused change's branch and merges the newest release tag into it, so it carries the fix. The studio resolves its own bookkeeping: `history.jsonl` keeps both sides' events in time order and `AI_STATUS.md` is written again; a conflict in anything else aborts the merge and the Human merges by hand. The merge is committed as `swstudio: resume <id> on <tag>`.
- **Backlog** `docs/changes/backlog.md`: an ordered list (`1. [profile] title — note`). `change add "<title>" [--profile] [--note]` proposes (the AI may, e.g. from post-launch review); `change move <from> <to>` reorders and is the Human's (refused inside Claude Code); `change new` without a title starts the top item and removes it. Each edit is committed so the next change starts from a clean tree. `change list` and the web show the backlog; the web adds ↑ buttons and a proposal box, and offers only *hotfix* while a change runs.

## D-102 — 3D settings on the web, folded floors, the riding lift (2026-11-05, P8 remainder)

- **3D settings** on the *Characters* page: the default style and, for each part (Director, secretary, receptionist, guard and the nine agents), a name and clothes and hair colours, saved to `studio3d` in the user config (`GET`/`POST /api/studio3d`). Empty fields are dropped, so the cast's own look stays; the values are checked like the config file; *Reset all* removes the block. The rest of the config file is kept as it is. `studio3d` gains `guard`.
- **Folded floors** in the Building view: *Fold idle floors* (per browser) turns idle and vacant floors into thin slabs with their label, so a tall tower of finished projects stays readable; labels never overlap.
- **The riding lift**: when another floor starts working, the lift car (office) or the great lantern (palace) rides there in 2.5 s instead of jumping.

## D-103 — GIF of the day (2026-11-05, P8c remainder)

- ⋯ → *GIF of the day* in the office samples the day's replay into 40 frames (from ten minutes before the first event to ten after the last), each with its clock, at 480 px wide, and saves `<project>-<date>.gif` (looping, 0.15 s a frame). Each frame is read from the canvas right after its render.
- The encoder is the studio's own (`web3d/gif.js`, no library): a fixed 252-colour palette (6 red × 7 green × 6 blue levels), nearest colour per pixel, LZW with table resets; a test reads the GIF back and compares every pixel.

## D-104 — Large repositories in `adopt`: one reader per module (2026-11-05, P2c-2 remainder)

- **The scan finds modules (no tokens)**: code files (by extension; generated files and `.d.ts` left out) grouped by top-level folder, or by the folder inside a container (`src`, `lib`, `libs`, `app`, `apps`, `packages`, `modules`, `services`, `Sources`); `.` holds root files. Each module has its file count and bytes. `scan.json` gains `modules`, `large` (from 300 code files or 3 MB of code) and `moduleBudget`. Shown by `adopt` on the CLI and the web.
- **Workflow `swstudio-adopt-scan`** (generated into `.claude/workflows/`, checked like the others, allowed by name): one read-only `swstudio-architect` per module, `concurrency` at a time, answers a fixed JSON schema (purpose, public API, dependencies, tests, TODOs, risks, hypotheses) in at most 400 words; then one architect writes the baseline from the Prompt Package plus the summaries, reading code only to settle a doubt. Modules whose reader failed are named to it.
- **Budget**: user config `budget.tokens_per_module` (default 300,000), copied into `scan.json` at adopt time and told to each reader. A workflow cannot stop an agent mid-way, so this is guidance; the ledger still counts the stage against `tokens_per_stage`.
- Used for any case when `large` is true (case D needs it most): skill `swstudio-run` runs it instead of `swstudio-stage` for stage `baseline`; without workflows it calls the architect once per module, then once for the baseline.
- **Not verified here**: a real run on a large repository (needs a Claude Code session and tokens).

## D-105 — Fixes from the review after the upgrade (2026-11-05)

- **One shape for the backlog.** `docs/changes/backlog.md` is only the Human's queue (D-101): `1. [profile] Title — note` lines. Rewriting it (`change add`, `change move`, `change new` from the top item) replaces only those lines and keeps every other line where it was, so nothing a person or an agent wrote there is lost. The instructions that wrote other shapes are fixed: change `intake` and `release` no longer write a status line there (`change list` shows status) and propose follow-ups with `swstudio change add`, now allowed in the project settings; the adopt `baseline` writes its TODOs in the item form.
- **`change resume`** stages `AI_STATUS.md` after rewriting it, so the resume commit leaves a clean tree.
- **Known limit: the web API and an agent's shell.** The web UI's Human-only routes refuse only when the server itself runs inside Claude Code (D-062). A `swstudio ui` the Human started in their own terminal has no `CLAUDECODE`, so an agent in an interactive `work` or `auto` session (not sandboxed, D-071) could call `POST /api/projects/<id>/approve` with `curl` and the `x-swstudio` header. Project settings now deny Bash commands naming `api/projects/*/approve`, `reject`, `reopen` and `backlog`. That stops the plain call, not an agent that builds the URL in pieces; there is no full fix while the page and the agent share a machine, since an agent can read whatever the page reads. Headless `swstudio run` is not exposed: its sandbox allows the network only to GitHub and the package registries. History records every approval. Close `swstudio ui` while an agent session runs unattended.

## D-106 — Design providers `stitch` and `local-model` (2026-11-22)

- **Two more providers** beside `claude-design` and `manual` (D-054): `stitch` and `local-model`. Existing projects and the two first providers are unchanged. The Prompt Package names each provider's adapter skill from one map (`DESIGN_PROVIDER_SKILLS`) instead of a hard-coded name.
- **`stitch`** (skill `swstudio-design-stitch`): the Human designs in Google Stitch. When a Stitch MCP server is connected in the Claude Code session the skill exports screens and tokens through it, else the Human exports HTML and images into `docs/spec/design/stitch/`. The studio holds no Stitch key and calls no Stitch API. Designs leave the machine.
- **`local-model`** (skill `swstudio-design-local`): a model on this machine draws every screen and state, so drawing and redrawing cost no Claude tokens. Claude still writes the design system once: `tokens.json`, optionally `docs/spec/design/kit/theme.css`, and `docs/spec/design/screens.yaml` (product, screens with states and briefs, flows). Then `swstudio design generate` draws one frame (one screen in one state) per request, and `swstudio design revise <frame> [note] [--fix-issues]` redraws one.
- **Kits, not free drawing.** A trial on a Mac mini M4 (24 GB) with Qwen3.6-35B-A3B showed that a model drawing whole iPhone screens freely breaks layout (cut sheets, buttons under the home indicator) and takes 14 minutes for 8 screens. With a fixed kit (stylesheet + guide of snippets) and one frame per request, the same 8 screens took under 3 minutes and were clean. Kits are workflow content: `workflows/software/1.0.0/design-kits/<kit>/` (`kit.json`, stylesheet, guide, icon sprite). The first kit is `ios`; Android and web kits come when a project needs them, without code changes.
- **The app's own look.** `kit.json` maps the kit's CSS variables to DTCG token names (`color.primary`, `font.family.body`, `radius.card`…), so one kit gives each project its colours, type and radii; `theme.css` restyles the kit's classes (card, button and tab-bar shapes). The trial re-skinned the same 8 frames into three distinct looks without redrawing them.
- **Model server lifecycle.** The studio starts `llama-server` (llama.cpp) with the configured model on a free local port, waits for `/health`, and always stops it, also on errors. With `local-model.url` it uses a server already running instead. Settings are per machine, in the user config only (`swstudio config set local-model.server|model|url|context|browser`; `--project` is refused). Model files stay outside the studio and projects (13+ GB; machine paths); a missing drive gives a clear `ConfigInvalid`.
- **What `generate` writes** (product line only): `mockup/fragments/<frame>.html`, a self-contained `mockup/gallery.html` (kit, tokens and theme inlined, flows drawn from `screens.yaml`), `screens/<frame>.png` rendered with a headless Chromium browser, `mockup/layout-report.json`, and `design-reference.yaml` (`provider.id: local-model`, `integration: api`). The agent still writes the ADR. Refused once `design-approval` locked the reference.
- **Layout check.** In the browser every frame is measured: text or controls past the screen edge, content under the kit's bars (status bar, tab bar, home indicator, action bar), and containers that must fit (sheets, action bars) hiding content. Classes the kit does not define are listed too. `revise --fix-issues` sends the measured problems back to the model.
- **Model output is untrusted.** Only the frame element is kept; scripts, styles, links, frames, event handlers, `javascript:` and remote `url()` are removed before it is written or rendered.
- **New error code** `LocalModelFailed` (server did not start, did not answer, answered without a frame).
- **Limits.** A change's `design-delta` is not drawn by the local model yet (the instruction says to record images as with `manual`). `design generate|revise` are CLI only for now (web parity exception); a web review page is a later milestone. The provider list then still lived in Core; D-107 moved it to the workflow manifest.


## D-107 — Design providers are declared by the workflow (2026-11-22)

- **Core no longer names any design tool** (SPEC: Core must not know Figma, Stitch, Claude Design). A provider id is only a kebab-case id there; the list D-054 and D-106 kept in Core is gone.
- **Workflows declare them**: optional `design_providers: [{ id, skill, description }]` in the manifest, with unique ids. `software`, `software-change` and `software-hotfix@1.0.0` declare `claude-design`, `stitch`, `local-model` and `manual`, as choices without a default. An added optional field changes no stage, gate or artifact, so the versions are edited in place.
- **Checked where it is used**: `config set design-provider` accepts a provider the project's workflow declares (`--project`), or one any installed workflow declares (user config). The Prompt Package takes the adapter skill from the manifest, lists the workflow's choices when none is set, and has no design-provider line for workflows without providers. The web dropdown shows the workflow's providers, with their descriptions, and the current one selected.

## D-108 — Frame expectations in `screens.yaml` (2026-11-22)

- **Why**: in the first real run the local model drew a sheet as a full screen and forgot the dark mode of a settings screen. The layout check (D-106) measures geometry, so it could not see either.
- **What**: a screen or a state may declare `expects: { dark, contains, text }`: dark mode on the root, kit classes the frame must use (`sheet-overlay`, `tabbar`), and copy it must show. A screen's expectations apply to all its states; a state adds its own.
- **Checked on the HTML**, with or without a browser, after every `design generate`; misses are issues of kind `brief` in the output, in `layout-report.json` and in `revise --fix-issues`. The prompt also tells the model what the frame must have. `expects.contains` naming a class the kit (or the project theme) does not define is an error in `screens.yaml`.
- Deterministic and free; a model reviewing its own images (vision) stays an option for later.

## D-109 — A change's design delta drawn by the local model (2026-11-22)

- **Where**: change workflows declare `design_delta` (`software-change@1.0.0`: `docs/changes/{change}/spec-delta/design`), a folder that mirrors the product's design folder. Hotfixes have no design step and declare none. An optional manifest field, so the version is edited in place.
- **What**: on a change line `swstudio design generate|revise` reads the delta's `screens.yaml` (only the new and changed screens, in the product's format) and writes the gallery, frames, images, layout report and a delta `design-reference.yaml` into the delta folder. The kits come from the product's workflow; the change's own `tokens.json` or `kit/theme.css` win over the product's when present.
- **Changed screens start from the product's frame**: a frame whose id exists in the product's `mockup/fragments/` is sent to the model as the version to change, so unchanged parts stay as approved.
- **Locks**: a design folder is locked while any of its files is under an approved gate (the product's `design-approval`; a change's design gate when it hashes delta files). The product's design stays locked during a change.
- **Merge**: `release` merges the delta by the same rules as the rest of the spec delta: `screens.yaml` entries by id, frames and images copied over, tokens and theme applied, the changed screens put into the product's `design-reference.yaml`. The product gallery is rebuilt the next time the product design is drawn (known limit).

## D-110 — Reviewing local-model designs on the web (2026-11-22)

- **The project page's Design button** (shown when the provider is `local-model`) lists every frame as its rendered image, with the measured and `expects` problems, a link to the gallery, **Draw all**, **Rebuild images** (`--assemble-only`) and, per frame, **Draw**, or a note with **Redraw** and **Fix problems**. It works on the active line, so during a change it shows the change's delta. `design generate|revise` leave the web parity exceptions.
- **Background jobs**: the page starts `swstudio design …` detached, like the web's Run (D-071): one job per project (`.swstudio/design-run.json`, log in `.swstudio/design-run.log`, both git-ignored), checked before it starts (provider, screens.yaml, frame ids, a note or issues to fix, the gate lock), polled every 3 s while it runs, and stoppable. Stopping sends SIGTERM; the CLI then stops the model server before exiting, as Ctrl-C does.
- **Files**: `GET /api/projects/<id>/design-file?path=` serves only `.png` and `.html` files inside the line's design folder. The gallery is model-drawn HTML, so it is sent with a CSP of `default-src 'none'`, inline styles, same-origin images and `sandbox` (no scripts even if one slipped through the sanitising of D-106).
- Not Human-only: drawing changes no gate and runs a model on this machine; approving the design stays at the gate.

## D-111 — Lean cut: Claude Code first, no side surfaces (2026-11-29)

- **Why**: going from an idea to code took too long. The Human works in Claude Code (Claude Desktop's Code tab, or Remote Control from the phone), so the surfaces around it cost upkeep without helping a project ship.
- **Removed**: the web UI (`swstudio ui`, `src/web`), the 3D view (`web3d/`), the macOS app (`macos/`, `swstudio app`), the interactive menu, `adopt` and workflow `software-adopt`, `migrate` with the manifest `migration` block and state `backfill`, `cost` and `statusline` (the plan-limits doctor check with them), `learnings` (and lessons in the Prompt Package), `eval` and the workflow evals, `activity` and its `PostToolUse` hook, `building`/`project forget`, `docs generate|check` with `walkthrough.yaml` and the walkthrough guide, `software@0.1.0`–`0.3.0`, and the `studio3d` config block.
- **Kept**: state, gates, Human grants and hooks, `status`/`next`/`approve`/`reject`/`reopen`/`review`, `prompt`/`explain`, `check`, `change`, `design` (local model), `release`, `run`/`tasks`/`remote`/`work`, `claude sync`, `setup`/`doctor`. The token ledger stays only for the `run` budgets.
- **No migration**: a project stays on the workflow version it was created with; old projects are recreated, not moved.
- **Getting it back**: everything removed is at git tag `v1-full-studio` (in the original private repository, not in this one); restoring a part means adapting it to the current core, not rewriting it.
- Overrides SPEC (web UI, walkthrough synchronization, migration) where they disagree; SPEC is rewritten with the lean workflow.

## D-112 — Lean workflow 2.0.0: breadth first, depth per milestone (2026-11-29)

- **Why**: `software@1.0.0` had 21 stages and 10 gates, 7 of them before code; the first real project wrote 2063 lines of docs and stalled at the backend gate before design. Cutting depth, not features: every feature of the idea stays.
- **Milestones**: a milestone (M1, M2, …) is an app build that runs and can be tried on a real device. `brief` places every feature of `idea.md` in a milestone; M1 is the core of the idea.
- **Breadth first, depth per milestone**: up front, for the whole app, the app map, data, privacy and numbers (`requirements.md`), platforms, technology, backend and the architecture of every milestone with the seams later ones need (`tech.md`), and the design system, navigation and screen list (`design/design.md`). Detailed REQ/SEC, screens and tasks are written for M1 only; each later milestone is a `software-change@2.0.0` change. A change that alters the shared architecture says so in its scope, and the Human agrees at `change-scope`.
- **`software@2.0.0`**: `idea` → `brief` [scope] → `requirements` → `tech` [spec] → `design` [design] → `plan` → `build` → `verify` → `security` → `accept` [accept] → `ship` [release]. 11 stages, 5 gates, 3 before code. Decisions already in `idea.md` (new bootstrap input `decided`) are recorded, not analysed again.
- **`software-change@2.0.0`**: `scope` → `design-delta` [change-scope] → `plan` → `build` → `verify` → `security` → `accept` [accept] → `release` [release]. 8 stages, 3 gates (was 13 and 7). `software-hotfix@2.0.0` keeps its 4 stages, reading `tech.md`.
- **Removed**: demand validation, opportunity scorecard, separate platform/technology/backend stages, UX and design-brief stages, design handoff, the implementation-plan gate, the security gate (the audit stays as its own ungated `security` stage, by the read-only `security-auditor`, so it keeps a fresh context and no Edit tool; its report is reviewed at `accept`), post-launch review and its reminder skill, ADRs per gate, `constitution.md` and `threat-model.md` (into `tech.md`), EARS as a must, and the `i18n` blocks. 1.0.0 versions are deleted (D-111: no migration).
- **A gate covers the ungated stages before it** (Core, generic): `gateOutputs` returns the gate stage's outputs plus those of the ungated stages back to the previous gate. Review, grants, approval hashes, staleness and the Prompt Package's approved decisions use it. So the `spec` gate shows and locks `requirements.md` with `tech.md`, and `change-scope` covers the scope with the design. Duplicate outputs across stages stay invalid.
- **Agents**: the nine stay; `qa` checks quality, `security-auditor` audits security in its own stage (with `semgrep` and `trivy` when installed). Write scopes drop `docs/decisions/**`, `docs/design/**`, `ux.md` and `user-flows.md`.

## D-113 — Gates from the phone (2026-11-30)

- **Short forms**: besides `/swstudio-approve <gate>`, the Human may type exactly `duyệt <gate>` or `approve <gate>`, `trả lại <gate> <reason>` or `reject <gate> <reason>`, and `gửi build <platform>` or `distribute <platform>`. Only a whole message counts ("không duyệt scope" or a longer sentence grants nothing); a reject needs its reason; text is NFC-normalised. The transcript check (layer 3 of D-052) accepts the same forms for the exact target. The hook's context now names the one command Claude runs.
- **`distribute` is a Human action with a grant**: `swstudio release distribute <platform>` used to be refused inside Claude Code; it now needs a one-time grant (`/swstudio-distribute <platform>` or `gửi build <platform>`), bound to the hash of the approved commands file, used once, 30 minutes. So a build can go to testers from the phone. The `PreToolUse` hook also guards `swstudio release distribute`.
- **Verdict and Needs you**: a new artifact rule `decision_lines` (on every summarised file of the 2.0.0 workflows) requires a `Verdict:` line and a `Needs you:` list in the Decision summary (`none` when nothing). The labels stay in English; the Prompt Package says so.
- **`swstudio review --short`**: folds only explanations. Every Verdict, every Needs you item, every open question, the problems and the checklist are always printed; a file without the two lines is printed in full; under 60 lines nothing is folded. The coordinator skills post it at gates and run the full `review` on request. Review problems now cover every stage the gate covers.
- **Cleanup after D-111**: the web-only helpers (`startBackgroundRun`, the design job and file serving) and their gitignore entries are gone, and messages no longer point to `swstudio ui`.

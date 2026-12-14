# Backlog — V0.1 (M0–M10) and V0.2 (A1–A3)

Derived from [`SPEC.md`](SPEC.md) §73. Not a specification; SPEC wins on conflict.
One milestone per commit. Stop after each milestone until explicitly continued.

| Milestone | Status |
|-----------|--------|
| M0 Bootstrap | done |
| M1 Application Layer Skeleton | done |
| M2 Config + Project | done |
| M3 Workflow Registry | done |
| M4 State + History | done |
| M5 Artifact Contract | done |
| M6 Human Gates | done |
| M7 `aistudio new` | done |
| M8 `status` / `next` / `approve` | done |
| M9 Software Workflow | done |
| M10 Workflow Isolation | done |
| A1 Stage Instructions + Context Builder + `aistudio prompt` | done |
| A2 `aistudio explain` | done |
| A3 Walkthrough sync: `docs generate` / `docs check` + CI | done |
| A4 Starters + implementation Stage Instruction (D-030) | done |
| U1 Interactive menu for bare `aistudio` (D-031) | done |
| U2 Local web UI `aistudio ui` (D-032) | done |
| W1 `software@0.2.0`: decisions before design, requirements gate, measurement, full instructions (D-036) | done |
| W2 `aistudio migrate` (D-037) | done |
| W3 `software@0.3.0`: final `release` gate (D-039) | done |
| P0 Rename to `swstudio` + software only + safe state (D-040, D-041, D-059–D-061; [`UPGRADE_PLAN.md`](UPGRADE_PLAN.md)) | done |
| P1 Claude layer for projects (D-062, D-063) | done |
| P2a-1 `software@1.0.0`: spec-driven formats, new stages, generic migration (D-064) | done |
| P2a-2 `check trace`, starter contract v2, design adapters, post-launch reminder, traceability view (D-065) | done |
| P2b gate integrity and review: `check artifacts`, `reject`, `reopen`, `review` and the web review screen (D-066); instruction evals `swstudio eval` (D-098); reject/reopen in the menu (D-100) | done |
| P2c-1 changes after release: per-change state, `software-change@1.0.0`, `software-hotfix@1.0.0`, `change new`, `list`, `status`, `--product`, `eject`, web (D-067); hotfix pre-emption, backlog, `change resume` (D-101) | done |
| P2c-2 `adopt`: scan, as-built baseline, gate `adopt-baseline`, `adopt --finish`, web (D-068); one reader per module for large repositories (D-104) | done |
| P3 agent team: nine `.claude/agents/swstudio-*.md`, stage `agent:`, write-scope hook, two-pass reviewer, coordinator skill `swstudio-run`, MCP per agent (D-069); `doctor` coordinator-model warning (D-094) | done |
| P5 deterministic checks: `swstudio check` (approved commands, trace, artifacts, gitleaks, osv-scanner, contrast, color drift, l10n), report file, doctor scanners, weekly starters scan, web (D-070); unused translation keys, spacing/radius drift (D-093); a11y/perf with budgets (D-095), visual diff (D-096), release prepare/distribute and project CI (D-097) | done |
| P4 automation: generated workflows `swstudio-stage` / `swstudio-implement`, `swstudio run` (headless, sandboxed, budget cap), `run --desktop`, `remote`, `tasks`, web Run/Stop (D-071) | done |
| P6 token ledger: usage per stage from the transcripts and `claude -p`, `swstudio cost`, token budgets per stage and per run, dollars only on `billing: api`, web (D-072); per-task cost, plan usage limits via `swstudio statusline`, multi-project dashboard (D-094) | done |
| P7 learnings across projects: `learnings.md` next to the config, AI proposes (`learnings add`), only the Human accepts or removes, accepted lessons in the Prompt Package by stage or agent tag, web page (D-073) | done |
| P8a activity data layer: async `PostToolUse` hook, `.swstudio/activity.jsonl` with redaction, `swstudio activity`, replay API and SSE stream, live *Activity* card (D-074) | done |
| P8b 3D Studio view: isometric office from the StudioView model, zones by agent role, staff and attention bubble, documents, hover labels and legend, `/3d` scripts with an import map (D-075) | done |
| P8c gate ritual (states), clock and theme lighting, agents go home at night, replay of a day with lanes, PNG photo (D-076); walking and motion came with D-090/D-099; GIF of the day (D-103) | done |
| P8d Building view (`building.yaml`, vacant floors, `swstudio building`, `project forget`), `studio3d` customisation, tokens decor (D-077) | done |
| P9 macOS app: Swift shell (WKWebView) starting `swstudio ui`, menu-bar count and notifications, `swstudio app build`, ad-hoc signed, doctor checks swiftc (D-078) | done |
| UI PR A: app shell for 2D and 3D (top bar, projects, gates, agent team, needs-attention cards, live activity in words, phone tabs), `run --answer` and the web *Answer* (D-082) | done |
| UI PR B1: the mockup's frame, theme switch, views switched in place, office overlays and bottom toolbar, follow agent, merged live activity (D-083) | done |
| UI PR B2: 2D board (stage card + tools menu, agent cards and drawer, task board, stage strip, artifacts) (D-084) | done |
| Web UI parity: test that places every CLI command on the web or in an exception; web Tasks, Migrate, design provider, Remote Control (D-079) | done |
| Design providers `stitch` and `local-model`: kits in the workflow (`ios`), `swstudio design generate|revise`, model server started and stopped by the studio, layout check, `config set local-model.*` (D-106) | done |
| Design providers declared by the workflow (D-107); frame expectations in `screens.yaml` (D-108); a change's design delta drawn by the local model (D-109); web review page with background draw jobs (D-110) | done |
| Design: Android and web kits (several frame sizes); rebuild the product gallery when a change's delta is merged; real Stitch trial; a vision model reviewing its own frames | todo |
| Real-session checks: hooks, grants, activity verified; agent write scope moved to the settings hook; headless runs carry the studio's rules, web tools and `swstudio *` sandbox exclusion in --settings; one real stage ran end to end; implementation fallback without dynamic workflows verified (D-080); saved workflows and Remote Control not yet checked | done |
| L1 Lean cut: remove web UI, 3D view, macOS app, menu, `adopt`, `migrate`, `cost`/`statusline`, `learnings`, `eval`, `activity`, walkthrough docs, `software@0.x` and `software-adopt` (D-111); full studio at tag `v1-full-studio` | done |
| L2 Lean workflow: `software`, `software-change`, `software-hotfix@2.0.0`, milestones, independent security stage, a gate covers the ungated stages before it (D-112) | done |
| L3a Gates from the phone: short forms, `distribute` grant, Verdict/Needs you, `review --short` (D-113) | done |
| L3b Real project trial from scratch on Remote Control (real-session checks) | todo |

---

## M0 — Bootstrap

- **Goal:** buildable, testable TypeScript CLI skeleton with `aistudio --help`.
- **Files:** `package.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `.gitignore`, `README.md`, `src/cli/index.ts`, `src/cli/program.ts`, `tests/unit/cli-program.test.ts`, `tests/unit/architecture-boundaries.test.ts`, governance docs.
- **Acceptance:** `pnpm build`, `pnpm typecheck`, `pnpm test` pass; `node dist/cli/index.js --help` prints usage; `bin.aistudio` points at `dist/cli/index.js`; no workflow logic.
- **Tests:** program name/version/help; boundary test (import rules + Core vocabulary ban).
- **Risks:** ESM/NodeNext config friction; placeholder code creeping in.

## M1 — Application Layer Skeleton

- **Goal:** typed result/error contracts and CLI → Application delegation pattern.
- **Files:** `src/core/errors/` (StudioError base + the 11 SPEC §66 codes + `ProjectInvalid`, each with `what` / `why` / `next`), `src/application/index.ts` (re-exports for CLI), `src/cli/render-error.ts`, `src/cli/index.ts` (top-level error handling and exit codes).
- **Acceptance:** CLI catches `StudioError` and renders what/why/next; unknown errors render a generic message with exit code 1; no use case logic yet beyond what M2+ needs.
- **Tests:** error construction and codes; CLI error renderer; boundary test still passes.
- **Risks:** inventing a generic result/command bus. Keep to plain functions returning plain objects.

## M2 — Config + Project

- **Goal:** load global config; discover and read project metadata; safe paths; slugs.
- **Files:** `src/core/config/` (zod schema, loader, `AISTUDIO_CONFIG`, `~` expansion), `src/core/project/` (project.yaml schema, `findProjectRoot(cwd)` walking up, slug), `src/core/fs/safe-path.ts`. Add deps: `zod`, `yaml`.
- **Acceptance:** `ConfigMissing` when no config; invalid config → typed error; `ProjectNotFound` when no `.aistudio/project.yaml` above cwd; `ProjectInvalid` on corrupt YAML/schema; `resolveInside(root, rel)` rejects absolute, `..`, NUL, and symlink escapes → `UnsafePath`; slug lowercases, strips diacritics (NFD), collapses non-alnum to `-`, rejects empty.
- **Tests:** config load/missing/invalid/relative paths/paths with spaces; discovery from nested dir; corrupt project.yaml; slug cases incl. Vietnamese diacritics; path safety cases.
- **Risks:** symlink escape; platform path differences; over-generalizing config.

## M3 — Workflow Registry

- **Goal:** parse, validate and register workflows by `id@version` with per-manifest isolation.
- **Files:** `src/core/workflow/` (strict zod schema, parser, graph + contract validation), `src/core/registry/` (recursive discovery, registry with valid entries + diagnostics, `resolve(id, version)`), `tests/fixtures/workflows/`.
- **Acceptance:** all SPEC §14 rejections + D-006/D-007; discovery per D-014; duplicates exclude all conflicting entries (SPEC §13); resolution precedence per D-009; invalid manifest never hides valid ones.
- **Tests:** schema; parser errors; duplicate stage, invalid initial, invalid next, self-loop, cycle, unreachable, merge (in-degree > 1), unsafe paths, duplicate gate IDs, bootstrap not in initial outputs, template/output collision, terminal/non-terminal `next`; registry duplicates/malformed/missing id/missing version.
- **Risks:** discovery reading template files as manifests; identity derived from folder names; first-wins bugs.

## M4 — State + History

- **Goal:** canonical state persistence and append-only history.
- **Files:** `src/core/state/` (schema incl. `approved_gates`, load with validation against bound workflow, pure transition function), `src/core/fs/atomic-write.ts` (temp → fsync → rename → dir fsync), `src/core/history/` (event schema, append).
- **Acceptance:** `StateInvalid` on corrupt YAML, unknown stage, unknown/duplicate gate IDs, workflow mismatch with project.yaml; atomic write leaves the old file intact on failure; history appends one JSON line with `ts`.
- **Tests:** state load/write round-trip; corrupt cases; atomic write failure simulation; history append and ordering; pure transitions (ungated, terminal).
- **Risks:** non-atomic writes; history becoming a hidden state dependency.

## M5 — Artifact Contract

- **Goal:** structural validation of a stage's `requires` and `outputs`.
- **Files:** `src/core/artifacts/`.
- **Acceptance:** returns missing requires/outputs lists; existence check is file-only (directories do not count); all paths go through safe-path; `ArtifactMissing` lists every missing path.
- **Tests:** present/missing/directory-instead-of-file/unsafe path/symlink escape.
- **Risks:** semantic validation creep (out of scope for V0.1).

## M6 — Human Gates

- **Goal:** pending and approve semantics with canonical `approved_gates`.
- **Files:** `src/core/gates/`, extend `src/core/state/` transitions.
- **Acceptance:** gated `next` → `WAITING_FOR_HUMAN` + `current_gate` (D-002); `next` while waiting → `TransitionInvalid` (D-003); approve with no pending gate → `GateNotPending`, state unchanged; approve revalidates artifacts, records gate once, completes stage, transitions, clears gate in one state write; events `GATE_PENDING`, `GATE_APPROVED`.
- **Tests:** pending, approve, double approve, approve after artifact deleted, approve unknown ID, reload state → `approved_gates` present without history.
- **Risks:** bypass paths via `next`; partial writes.

## M7 — `aistudio new`

- **Goal:** create a project from a selected workflow.
- **Files:** `src/application/create-project.ts`, `src/core/status/` (AI_STATUS.md renderer), `src/cli/commands/new.ts`, `tests/integration/new.test.ts`.
- **Acceptance:** flow per SPEC §17; non-interactive flags per D-010; `ProjectAlreadyExists` if destination exists; no writes outside `projects_root`; template copied without symlinks; `approved_gates: []`; bootstrap artifacts written only to workflow-declared paths; `git init` per D-013; `AI_STATUS.md` rendered.
- **Tests:** happy path with fixture workflow; already exists; unsafe name/slug; missing required bootstrap input; git missing warning; no hard-coded paths (boundary test).
- **Risks:** partial project on failure (write into temp dir then rename into place); hard-coding software paths.

## M8 — `status` / `next` / `approve`

- **Goal:** the remaining three commands end-to-end.
- **Files:** `src/application/get-project-status.ts`, `advance-workflow.ts`, `approve-gate.ts`, `src/cli/commands/{status,next,approve}.ts`, `src/cli/render/*.ts`, integration tests.
- **Acceptance:** status shows project, workflow@version, stage, status, pending gate, missing artifacts, suggested action (structured from Application, rendered by CLI); next/approve per SPEC §19–20 and D-002–D-004; every mutation re-renders `AI_STATUS.md`.
- **Tests:** integration over fixture `A → B[gate] → C`; failure paths: missing config, corrupt project/state, missing workflow, wrong version, missing artifact, approve without pending gate.
- **Risks:** CLI accumulating logic; renderer reading state from Markdown.

## M9 — Software Workflow

- **Goal:** ship `workflows/software/0.1.0/` exactly as SPEC §82 plus the Cafe Spot walkthrough.
- **Files:** `workflows/software/0.1.0/{workflow.yaml,README.md,template/}`, `docs/guides/software-workflow-walkthrough.md`, `docs/guides/GETTING_STARTED.md`, golden-path integration test.
- **Acceptance:** manifest validates; template has no declared outputs; golden path from SPEC §68 passes and asserts `approved_gates` after reload; full lifecycle reaches `COMPLETED`; walkthrough covers every item in SPEC §57 and the bootstrap prompt; no default platform/tech/backend/design/AI provider.
- **Tests:** golden path; full end-to-end walk through all 17 stages and 7 gates.
- **Risks:** walkthrough drifting from manifest; provider names creeping into the manifest.

## M10 — Workflow Isolation

- **Goal:** prove Core is domain-agnostic and workflows are independent.
- **Files:** `workflows/architecture-test-game/0.1.0/`, `workflows/architecture-test-film/0.1.0/`, `tests/integration/isolation.test.ts`.
- **Acceptance:** fake `A → B[gate] → C` works via all four commands with no Core change; removing game keeps software + film working and a game-bound project returns `WorkflowNotFound`; malformed manifest and duplicate key do not disable unrelated workflows; duplicates excluded entirely.
- **Tests:** as above, all on temp copies (D-015).
- **Risks:** tests mutating repository files; hidden coupling to software paths.

---

# V0.2 — Assisted AI Mode (SPEC §40–44, §58, §75)

No provider API calls. The studio builds prompts; the Human invokes the AI.

## A1 — Stage Instructions, Context Builder, Prompt Package, `aistudio prompt`

- **Goal:** `aistudio prompt [stage] [--copy]` produces a Prompt Package from workflow-owned instructions and only the relevant project files.
- **Files:** `src/core/instructions/`, `src/core/prompt/`, stage fields `purpose` / `instruction` / `context` in `src/core/workflow/`, `src/application/assisted.ts`, `src/cli/commands/assisted.ts`, `workflows/software/0.1.0/instructions/*.md`, walkthrough.
- **Acceptance:** instructions validated at load (D-024); context defaults to `requires` and must come from earlier outputs (D-025); the package lists approved decisions from `state.approved_gates`; `--copy` uses the clipboard; `InstructionMissing` for stages without an instruction.
- **Tests:** instruction parsing/validation; package content (only declared context, decisions, stop conditions, fence escaping); CLI prompt for current/named stage, `--copy`, unknown stage.
- **Risks:** dumping too much context; instructions duplicating manifest facts.

## A2 — `aistudio explain`

- **Goal:** explain the current (or a named) stage: purpose, inputs, expected outputs, gate, suggested action.
- **Files:** `src/application/assisted.ts`, `src/cli/commands/assisted.ts`.
- **Acceptance:** output matches SPEC §43 shape; marks which inputs/outputs exist; suggests `aistudio prompt --copy` when the stage has an instruction.
- **Tests:** current stage, named stage, stage without instruction.
- **Risks:** duplicating `status`.

## A3 — Walkthrough synchronization

- **Goal:** workflow facts in the walkthrough are generated and checked, prose stays human-authored.
- **Files:** `workflows/software/0.1.0/walkthrough.yaml`, `src/core/docs/`, `src/application/docs.ts`, `src/cli/commands/docs.ts`, `.github/workflows/ci.yml`.
- **Acceptance:** `aistudio docs generate` rewrites marked blocks; `aistudio docs check` exits 1 when a block is stale or markers are missing; the repo's own docs pass the check in tests and CI.
- **Tests:** block rendering; generate/check on temp repos (in sync, stale, missing markers, missing document); repo docs in sync.
- **Risks:** generating prose; marker corruption.

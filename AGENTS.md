# AGENTS.md — Rules for every agent working in this repository

The sole authoritative specification is [`docs/studio/SPEC.md`](docs/studio/SPEC.md).
[`docs/studio/ARCHITECTURE.md`](docs/studio/ARCHITECTURE.md) and [`docs/studio/DECISIONS.md`](docs/studio/DECISIONS.md) support it.
If anything here conflicts with SPEC, SPEC wins. Chat history is not a source of truth.

## Current scope

V0.1 — Workflow Foundation: `swstudio new | status | next | approve` (complete).
Work is delivered one milestone at a time (M0–M10, see [`docs/studio/BACKLOG.md`](docs/studio/BACKLOG.md)).
V0.2 — Assisted AI Mode: `prompt`, `explain` (complete).
Lean cut (D-111): the web UI, 3D view, macOS app, menu, `adopt`, `migrate`, `cost`/`statusline`, `learnings`, `eval`, `activity` and walkthrough docs are removed. D-111 overrides SPEC where they disagree. The Human works in Claude Code (Desktop Code tab, or Remote Control from the phone).
Current work: the upgrade in [`docs/studio/UPGRADE_PLAN.md`](docs/studio/UPGRADE_PLAN.md), one phase per PR, only when the Human says go. P0 (rename, software only, safe state) is done.
Do not implement other V0.3+ features (provider adapters, execution layer, `run`, design sync, tasks/PR automation, remote or multi-user web) without explicit instruction.

## Hard rules

- Do not hard-code workflow IDs.
- Core may use software vocabulary (D-040), but no workflow-specific logic.
- Do not put workflow business logic in CLI.
- Do not parse generated Markdown (`AI_STATUS.md`) as state.
- Do not overwrite existing projects.
- Do not silently migrate workflow versions.
- Do not execute arbitrary shell commands from workflow YAML.
- Do not add provider-specific dependencies to Core.
- Do not assume a default platform.
- Do not assume a default technology.
- Do not assume a default backend.
- Do not assume a default design provider.
- Do not assume a default AI provider.
- Do not add speculative abstractions.
- Adding/removing a workflow must not require Core changes.

## Layer boundaries

```text
src/cli          → may import src/application
src/application  → may import src/core
src/core         → imports nothing from application or cli
workflows/       → data only (YAML + static templates); never code
```

These boundaries are enforced by `tests/unit/architecture-boundaries.test.ts`.

## Canonical data

- `.swstudio/project.yaml` — project metadata, exact workflow `id@version` binding.
- `.swstudio/state.yaml` — canonical machine state, written atomically (temp → fsync → rename), always in the main git worktree.
- `.swstudio/lock` — held by every state-changing command; never committed.
- `.swstudio/history.jsonl` — append-only audit log; never a state dependency.
- `AI_STATUS.md` — generated view only.

## Workflow registry

- Identity is the manifest's `id@version`, never the folder name.
- Discover `**/workflow.yaml` under configured `workflow_roots`.
- Invalid manifests are isolated; duplicate keys exclude all conflicting entries for that key only.
- Versioned files live under `workflows/<id>/<version>/`.

## Engineering style

Small modules, explicit types, typed errors, pure validation functions, deterministic behavior.
Boring code over clever abstractions. Every abstraction must solve a current requirement.
Stack: Node.js, TypeScript, commander, zod, yaml, vitest. No DI framework, ORM, database, server framework, plugin framework or provider SDK.

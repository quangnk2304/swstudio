# Architecture — AI Software Studio (V0.1 + V0.2)

Supports [`SPEC.md`](SPEC.md). If this file conflicts with SPEC, SPEC wins.

## Layers

```text
HUMAN
  │
  ▼
CLI (src/cli)                 parse args, prompt, render structured results to the terminal
  │  imports application only
  ▼
Application (src/application) use cases: createProject, getProjectStatus, advanceWorkflow, approveGate
  │  returns structured results / typed errors, never terminal strings
  ▼
Core (src/core)               generic primitives: config, project, workflow, registry, state,
                              history, artifacts, gates, status document, errors
  │  reads data from
  ▼
Workflows (workflows/)        YAML manifests + static templates, data only
```

### Dependency rules

| From | May import | Must not import |
|------|------------|-----------------|
| `src/cli` | `src/application`, commander, @inquirer/select, node built-ins | `src/core` |
| `src/application` | `src/core`, node built-ins | `src/cli` |
| `src/core` | zod, yaml, node built-ins | `src/application`, `src/cli`, any provider SDK |

Core may use software vocabulary (D-040) but holds no workflow-specific logic and no provider SDK.
`tests/unit/architecture-boundaries.test.ts` enforces the import rules.

The CLI may reach typed errors and result types only through `src/application` re-exports.

## Repository structure

```text
ai-software-studio/
├── package.json, pnpm-lock.yaml, tsconfig.json, tsconfig.build.json, vitest.config.ts
├── README.md, AGENTS.md, CLAUDE.md, LICENSE
├── docs/
│   ├── studio/   SPEC.md, ARCHITECTURE.md, DECISIONS.md, BACKLOG.md
│   └── guides/   GETTING_STARTED.md, lean-flow-example.md, vi-du-cho-nguoi-moi.md
├── src/
│   ├── cli/
│   │   ├── index.ts          bin entry: runCli(argv, nodeIO())
│   │   ├── run.ts            runCli: parse, render StudioError, return exit code
│   │   ├── program.ts        commander program + command registration
│   │   ├── io.ts, node-io.ts injected terminal I/O (stdout, prompts, clipboard)
│   │   ├── render-error.ts   what / why / next
│   │   ├── render/           status, transition and other text renderers
│   │   └── commands/         new.ts, project.ts (status/next/approve), assisted.ts (prompt/explain), config.ts, check.ts (check trace|artifacts), design.ts (design generate|revise)
│   ├── application/
│   │   ├── index.ts          the only module the CLI imports
│   │   ├── environment.ts    AppContext → config + registry
│   │   ├── open-project.ts   cwd → main worktree → project → exact workflow → state; commitTransition; withProjectLock
│   │   ├── git.ts            main-worktree mapping, stage commits and gate tags (D-059, D-060)
│   │   ├── settings.ts       language, design-provider and local-model settings (config or project)
│   │   ├── design-local.ts   generateDesign: local model server start/stop, frames, gallery, PNGs, layout check (D-106); change deltas (D-109)
│   │   ├── workflows.ts      listAvailableWorkflows, describeWorkflow, chooseWorkflow
│   │   ├── create-project.ts createProject
│   │   ├── project-commands.ts getProjectStatus, advanceWorkflow, approveGate, rejectGate, reopenStage
│   │   ├── assisted.ts       buildStagePrompt, explainStage                   (V0.2)
│   │   ├── claude-assets.ts  CLAUDE.md block, settings, skills, slash commands, .mcp.json (D-062)
│   │   ├── claude-config.ts  writeClaudeLayer, syncClaudeConfig (claude sync)
│   │   ├── human-actions.ts  Human-only grants: requireHumanGrant, runHook (D-062)
│   │   ├── setup.ts          runSetup, runDoctor, workSession (D-063)
│   │   ├── automation.ts     runHeadless, run marker, sandbox settings, listTasks/setTask, background run (D-071)
│   │   ├── ledger.ts         tokens per stage from transcripts + history, for the `run` budgets (D-072)
│   │   ├── workflow-assets.ts .claude/workflows/swstudio-stage.js and swstudio-implement.js
│   │   ├── checks.ts         runChecks: swstudio check, .swstudio/checks/latest.json (D-070)
│   │   ├── scanners.ts       gitleaks, osv-scanner, repository walk (used by check)
│   │   ├── agents.ts         the nine agent definitions → .claude/agents/swstudio-*.md (D-069)
│   │   ├── changes.ts        newChange, listChanges (one active change, own branch, D-067)
│   │   ├── eject.ts          ejectProject (leave the studio, keep docs, D-067)
│   │   ├── review.ts         checkArtifacts, reviewGate (gate review screen, D-066)
│   │   ├── trace.ts          traceProject (check trace, D-065)
│   └── core/
│       ├── errors/           StudioError + typed codes
│       ├── fs/               safe-path, atomic-write, yaml helpers
│       ├── config/           global config schema + loader
│       ├── project/          project.yaml schema, discovery, slug, file names
│       ├── workflow/         manifest schema, linear graph + contract + template validation
│       ├── registry/         discovery, id@version registry, resolution
│       ├── state/            state schema, load/save, pure transitions
│       ├── history/          JSONL append
│       ├── artifacts/        requires/outputs existence checks, output hashes, gateOutputs (a gate covers the ungated stages before it, D-112), stale/unverified gates; checks.ts: content rules, Decision summary (D-066)
│       ├── gates/            pending gate + approve + reapprove + reject + reopen
│       ├── lock/             .swstudio/lock (ProjectBusy, stale-lock takeover)
│       ├── grants/           one-time Human grants, command parsing (slash commands and short forms, D-113), transcript check (D-062)
│       ├── claude/           pure merges of settings.json, .mcp.json, CLAUDE.md block
│       ├── status/           ProjectStatus model, next-action text, AI_STATUS.md renderer
│       ├── instructions/     Stage Instruction parsing + validation          (V0.2)
│       ├── tasks/            tasks.md parsing, tasks.yaml schema (D-071)
│       ├── ledger/           usage arithmetic, attribution of usage to stages by time (D-072)
│       ├── checks/           commands.yaml schema, WCAG contrast, color drift, missing translations (D-070)
│       ├── mockup/           screens.yaml + kit.json schemas, tokens → CSS, prompts, frame sanitising, gallery, layout-check script (D-106)
│       ├── agents/           agent ids, model, write-scope globs (D-069)
│       ├── trace/            REQ/SEC → task → acceptance-test tracing (pure, D-065)
│       └── prompt/           Context Builder + Prompt Package + Markdown       (V0.2)
├── workflows/
│   ├── software-change/2.0.0/          kind: change; the next milestone or a feature/small change after release, paths under docs/changes/{change}/
│   ├── software-hotfix/2.0.0/          kind: change; hotfix profile
│   └── software/2.0.0/                 workflow.yaml (incl. the changes block), instructions/, starters/, design-kits/ (D-106), template/, README.md
└── tests/
    ├── unit/                 one file per Core module + CLI program + architecture boundaries
    ├── integration/          new, lifecycle, software workflow, isolation (in-process CLI)
    ├── fixtures/workflows/   abc@1.0.0: A → B[gate b-review] → C
    └── helpers/              temp dirs, sandboxed studio, fake CLI I/O
```

### Deviations from SPEC §72 (explained)

1. `src/cli/run.ts`, `io.ts`, `node-io.ts` — the CLI runs in-process with injected I/O, so integration tests drive the real commands (DECISIONS D-022).
2. `src/application/` groups use cases by what they share: `project-commands.ts` holds status/next/approve because they share project loading and the commit sequence; `environment.ts` and `open-project.ts` hold that shared loading.
3. `src/core/fs/` — safe paths, atomic writes and YAML parsing are shared by several Core modules.
4. `src/core/status/` — Status is a Core concept (SPEC §4). `AI_STATUS.md` is a generated document file, not terminal output.
5. `tsconfig.build.json` builds `src/` only; `tsconfig.json` typechecks `src/` + `tests/`.
6. `docs/studio/BACKLOG.md` — the concrete milestone backlog. Not a specification.

## Canonical files in a product project

```text
<project>/
├── .swstudio/
│   ├── project.yaml     identity + exact workflow id@version binding
│   ├── state.yaml       canonical state (atomic writes; gate_hashes, last-writer host)
│   ├── history.jsonl    append-only audit log
│   ├── lock             held during state-changing commands (gitignored)
│   ├── grants/          one-time Human grants from /swstudio-approve|reject|reopen|distribute or their short forms (gitignored)
├── AI_STATUS.md         generated view, never parsed
├── CLAUDE.md            SWSTUDIO block (managed) + the project's own text
├── .claude/             settings.json (hooks, permissions), skills/swstudio-stage, commands/swstudio-*
├── .mcp.json            Context7 + starter MCP servers
├── .env.example         variable names only; .env* is gitignored
└── <workflow artifacts and template files>
```

## Runtime flows (V0.1)

- `new`: registry → select workflow (skipped when only one is offered) → collect `bootstrap.inputs` → slug → verify destination absent under `projects_root` → copy template → write `.swstudio/*` and `.gitignore` → write the Claude layer and `.env.example` → write bootstrap artifacts → render `AI_STATUS.md` → `git init -b main` → first commit → `swstudio/product` branch.
- `status`: map cwd to the main worktree → discover project (walk up) → load project + exact workflow → load state → compute missing artifacts, stale/unverified gates and the suggested action.
- `next`: take the lock → one-machine check → refuse while a gate is stale → validate requires/outputs of current stage → gated stage: set `current_gate`, `WAITING_FOR_HUMAN`; ungated: transition (or `COMPLETED` on terminal) → atomic state write → history append → render → commit on the `swstudio/…` branch → release the lock.
- `approve`: same frame; require pending gate → revalidate requires/outputs → record the hashes of the files the gate covers (its stage and the ungated stages before it, D-112), add gate to `approved_gates`, complete stage, transition, clear `current_gate` in one atomic write → history → render → commit + tag `gate/<line>/<gate>-<n>`. `approve <stale gate>` records new hashes only. Inside Claude Code (`CLAUDECODE` set) approve first requires a one-time Human grant and deletes it after acting (D-062).

State is written before history; a crash between them can lose one audit event but never corrupts state.

V0.2 commands are read-only on project state:

- `prompt [stage]`: open project → stage (default current) → Stage Instruction → Context Builder (declared `context` only; a file's `## Decision summary` only when it has one, D-064) → Prompt Package → Markdown (stdout or clipboard).
- `explain [stage]`: purpose, inputs/outputs with presence, gate, suggested action.

The Prompt Package is the contract that future automation (V0.3) will reuse; it is built in Core and carries no provider-specific fields.

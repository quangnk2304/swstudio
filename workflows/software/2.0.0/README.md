# Workflow `software@2.0.0`

Lean, spec-driven Software Development workflow (D-112): 11 stages, 5 Human Gates, 3 of them before code. Defined in [`workflow.yaml`](workflow.yaml). Example: [`docs/guides/lean-flow-example.md`](../../../docs/guides/lean-flow-example.md).

- **Milestones**: a milestone (M1, M2, …) is an app build that runs and can be tried on a real device. The brief places every feature of the idea in a milestone; none is dropped.
- **Breadth first, depth per milestone**: the app map, data, privacy, numbers, the architecture of the whole app, the design system, navigation and screen list cover every milestone. Detailed REQ/SEC, screens and tasks are written for M1 here; each later milestone is a `software-change@2.0.0` change after the `release` gate.
- Stages: `idea` → `brief` (gate `scope`) → `requirements` → `tech` (gate `spec`) → `design` (gate `design`) → `plan` → `build` → `verify` → `security` (read-only audit by `security-auditor`) → `accept` (gate `accept`, shows both reports) → `ship` (gate `release`). Stages without a gate run on without stopping.
- **Living spec** in `docs/spec/`: `requirements.md` (app map + M1 REQ/SEC), `tech.md` (platforms, technology, backend, architecture, threats, engineering rules), `commands.yaml`, `design/` (`design.md`, DTCG `tokens.json`, `design-reference.yaml`, `screens/`). Process records in `docs/product/` and `docs/execution/`.
- Every artifact starts with `## Decision summary` (at most 30 lines); Prompt Packages embed only that section of a context file and link the full file.
- Decisions the Human states in `idea.md` (platform, technology, pricing) are kept, not analysed again.
- **Design kits** (`design-kits/`, D-106): what the `local-model` design provider draws with; one per platform (`ios` first).
- The workflow assumes no platform, technology, backend, design provider or AI provider. `template/` holds static scaffolding only. `starters/` holds technology starters the coding AI may build from at `build` (see `starters/README.md`); they never influence the technology decision.

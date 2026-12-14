# Upgrade plan: AI Software Studio (`swstudio`)

Status: **P0 done (2026-11-01); P1 next.** Do not start any phase until the Human asks. Before coding each phase, present a file-level plan for that phase and wait for approval (one PR per phase).

Agreed on 2026-10-31. It replaces the earlier multi-domain direction (one Core shared by software, game and film workflows).

---

## 1. Decisions to record in `DECISIONS.md`

| ID | Decision |
|---|---|
| D-040 | The studio serves **software only**. No shared multi-domain Core; other domains (video, game, …) become separate, independent studios/repos. Core may use software vocabulary. |
| D-041 | Rename to **AI Software Studio**, CLI **`swstudio`** (details in §2). |
| D-042 | **Claude Code first**: agents, hooks, skills, `claude -p`. `swstudio prompt` stays as the fallback for other AIs. |
| D-043 | **Borrow formats and techniques** from Spec Kit, Kiro (EARS), OpenSpec, Superpowers and BMAD. Do not install them in projects or depend on them. |
| D-044 | **Every agent uses Opus** (`model: opus` alias, currently `claude-opus-5-5`). Token savings come from context discipline, not cheaper models. |
| D-045 | **Security audit**: security requirements from the start, a threat model in architecture, scanning per PR, and a `security-audit` stage with a `security` gate (§6). |
| D-046 | **`swstudio run`** automates stages and the task loop, and **always stops at gates**. It never approves. The orchestration runs as **saved Claude Code dynamic workflows** (`.claude/workflows/swstudio-*.js`, catalog in §8b) for the automatable stages, and a single agent call through skill `swstudio-stage` for document stages; no custom orchestrator. |
| D-047 | **Token and cost ledger** per stage and task, with budgets. |
| D-048 | **Approved artifacts are locked**: a gate records sha256 hashes of its outputs; later edits mark the gate stale. **`swstudio reopen <stage>`** goes back and marks every later gate for re-approval. Stages auto-commit; every approval is tagged `gate/<product-or-change-id>/<gate>-<n>` (unique per approval, separate from branch names). |
| D-049 | **`run` and `auto` execute in Claude Code's built-in sandbox** (OS-level on macOS; works with Xcode and the Simulator) with limited network and write scope. Devcontainer is only an opt-in for web/backend projects (it cannot build iOS). |
| D-050 | **Validation without user interviews**: an optional `demand-validation` stage (landing page, waitlist, fake-door test) and a `post-launch-review` stage after release. |
| D-051 | **Life after MVP**: cross-project `learnings.md`. (The `software-change` workflow and `swstudio adopt` moved to P2c, D-056.) |
| D-052 | **`auto` mode + remote Human-only commands**: any interactive session (Desktop, terminal or phone via Remote Control) runs the workflow with skill `swstudio-run`. The Human approves, rejects or reopens remotely by typing `/swstudio-approve`, `/swstudio-reject` or `/swstudio-reopen`; a hook turns that Human-typed command into a one-time grant, so the AI still cannot approve, reject or reopen on its own. |
| D-053 | **Remote work goes through Remote Control on the Human's Mac** (`claude remote-control --spawn worktree` or Desktop's "Use this computer from your phone and claude.ai"), with Claude's **native mobile push** instead of ntfy/Telegram. Sessions stay local, so hooks, agents, skills and the sandbox keep working. Claude Projects (beta), Dispatch and cloud sessions are later options only. |
| D-054 | **UI design is provider-neutral, Claude Design by default**: the repo holds the source of truth (`design-reference.yaml`, `tokens.json` in W3C DTCG format, `screens/*.png`); providers are thin adapters (`claude-design` default via Design / Design System artifacts, `manual`, `figma` later); a new `design-system` stage; code uses generated tokens; token drift and visual diff checks (§4.1). |
| D-055 | **Optional 3D Studio view (P8)** in the web UI only, off by default (2D stays the default): an office floor where departments sit clockwise in workflow order around a central command core (Director office + gate meeting room). Read-only, token-free at runtime, render-on-demand. Characters: stylised chibi (changed 2026-11-04 from anime); rig and furniture adapted from my-office (MIT, with notice). |
| D-056 | **Existing projects: onboarding and continued operation (P2c)**: one `swstudio adopt` command for every kind of existing project (old studio project → `migrate`; studio-style docs → import; own docs → import + fill gaps; code only → reconstruct from code), read-only on code, a baseline gate, then either `software@1.0.0` at the matching stage or `software-change@1.0.0` for released products, with a living spec (`docs/spec/`) and per-change folders (`docs/changes/<id>/`), OpenSpec-style. |
| D-057 | **Living spec from the start**: stages write the product spec straight into `docs/spec/` (requirements, architecture, threat model, constitution, technology decisions, UX and design files); process records (research, opportunity, ADRs, reports) stay in their own folders. Release only tags the spec version; there is no consolidation step. `software-change` writes its deltas in `docs/changes/<id>/spec-delta/` and merges them into the same `docs/spec/` files only when the change closes after its release, so `docs/spec/` always matches the released product. |
| D-058 | **Optional macOS app (P9)**: a thin Tauri shell around the existing web UI, for the Human's own Mac only, built from source and signed ad-hoc (no Apple Developer account). No native rewrite; the web UI stays the single UI. |

Also update `SPEC.md` (remove the domain-neutral Core principle and the game/film material; rewrite §44 "Why not skills yet"; mark §54 as being implemented), `AGENTS.md`, `CLAUDE.md`, `ARCHITECTURE.md`, `BACKLOG.md`, `README.md` and the guides.

---

## 2. Rename

Measured on 2026-10-31: 458 occurrences of `aistudio` in 65 files (starters excluded). `swstudio` was free on the machine and on npm.

| Item | Old | New | Backward compatibility |
|---|---|---|---|
| Repo | `ai-indie-studio` | `ai-software-studio` | GitHub redirects the old URL after the Human renames the repo |
| Package / bin | `ai-indie-studio` / `aistudio` | `ai-software-studio` / `swstudio` | Keep an `aistudio` alias for one version that prints a deprecation warning |
| Project dir | `.aistudio/` | `.swstudio/` | `swstudio migrate` renames it; until then commands still read `.aistudio/` and suggest migrating |
| Config | `~/.config/aistudio/config.yaml`, `AISTUDIO_CONFIG` | `~/.config/swstudio/config.yaml`, `SWSTUDIO_CONFIG` | Fall back to the old file and variable when the new one is absent |
| Web header | `x-aistudio` | `x-swstudio` | Not needed (client and server ship together) |
| `AI_STATUS.md` | unchanged | unchanged | Name is already neutral |

**Changed on 2026-11-01 (D-041):** no backward compatibility. The Human removes the old studio from their live project and re-adds it with the new studio (P2c `adopt`), so P0 shipped without the `aistudio` alias, the `.aistudio/` fallback and the old-config fallback.

No short alias such as `sws` (collision risk); the Human may add a shell alias. The Human must rename the GitHub repo, relink the global CLI and run `migrate` on old projects.

---

## 3. What we borrow, and from where

Formats and techniques only (D-043). Verify each source's official repo, format and license before the phase that uses it. The version and star figures found during research came from third-party blogs and are unverified.

| Source | Borrowed | Used in | Not taken |
|---|---|---|---|
| GitHub Spec Kit | constitution → spec → plan → tasks; `tasks.md` with IDs, dependencies and `[P]` parallel markers | P2a (`constitution.md`, `tasks.md`), P4 (parallel tasks) | The `specify` CLI (overlaps `swstudio`) |
| Kiro | EARS acceptance criteria ("WHEN … THE SYSTEM SHALL …"); Requirements → Design → Tasks | P2a (`requirements.md`) | The IDE (AWS lock-in) |
| OpenSpec | Living spec, change proposals and spec deltas | P2c (`software-change`), D-057 (`docs/spec/`) | Its CLI and file layout as-is |
| Superpowers | Subagent-driven development: a fresh subagent per task, two-stage review (spec compliance, then code quality) | P3–P4 task loop | The full brainstorm loop (token-heavy) |
| BMAD-METHOD | Role split Analyst / PM / Architect / Dev / QA | P3 agent team (9 agents, far leaner) | 20+ personas |
| Claude Code | Subagents with restricted tools, hooks, skills, saved dynamic workflows, `/deep-research`, headless `claude -p`, worktrees, Remote Control server mode, native mobile push, GitHub Action, `/security-review` | P1, P3, P4, P5 | Long-running multi-member agent teams (cost scales with members) |
| OWASP ASVS / MASVS / Top 10 for LLM, STRIDE | Security requirements, checklists, threat model | P2a, security-audit | — |
| W3C Design Tokens (DTCG) | Neutral `tokens.json` format | P2a design stages, P5 token drift | A custom token format |
| Claude Design artifacts (Design, Design System) | Default design provider | P2a | Standalone claude.ai/design (closes 2026-12-14) |
| gitleaks, osv-scanner, semgrep, trivy, Playwright MCP | Deterministic scanning and e2e | P5, validation, security-audit | Writing our own scanners |

Why not install the frameworks: each brings its own CLI, prompts and personas (more tokens, conflicting orchestration), and they release often (workflow breakage). Security tools are used as-is because they are deterministic and token-free.

---

## 4. Workflow `software@1.0.0`: 21 stages, 10 gates

```
idea
→ product-research
→ product-opportunity [gate]
→ demand-validation                 NEW, optional: landing page / waitlist / fake door, or "skipped" + reason
→ requirements [gate]               REQ-IDs + EARS, SEC-IDs, legal & privacy (incl. VN Decree 13/2023, GDPR, store forms)
→ platform-analysis
→ technology-analysis [gate]
→ backend-necessity-analysis [gate]
→ ux                                flows and every state (empty, loading, error, offline)
→ design-brief                      includes the chosen design provider (§4.1)
→ design-system                     NEW: tokens (W3C DTCG) + base components, once per project
→ design [gate]                     screens per flow and state, using the design system; the Human reviews and comments
                                    on the phone; optional clickable HTML prototype for key flows
→ design-handoff                    design-reference.yaml + tokens.json + screens/*.png; token → code mapping
→ architecture [gate]               plus STRIDE threat model, constitution.md, crash reporting/observability choice
→ implementation-plan [gate]        tasks.md: T-ID, REQ/SEC, dependencies, [P], tests, files
→ implementation                    task loop: acceptance tests first (from EARS) → implement → check → review → PR
→ validation                        deterministic checks (incl. token drift) + QA (incl. visual diff vs screens) + whole-change review
→ security-audit [gate: security]   NEW
→ human-acceptance [gate]           the Human tests a real build on every approved platform (channel per platform, §4.2)
→ release-ready [gate: release]     privacy policy, terms, store privacy forms; version, changelog, store metadata prepared (the Human submits);
                                    tags the spec version; the project then continues with `software-change` (P2c)
→ post-launch-review                NEW, scheduled and non-blocking (see below): real metrics vs success signals → continue / change / stop;
                                    retrospective into learnings.md; a reminder is created at release for N weeks later
```

- **After `release-ready`** the product state becomes `released` and changes may start at once (P2c). `post-launch-review` is a **scheduled, non-blocking** stage: it runs when its reminder fires, alongside any change, and its findings go into the change backlog.
- Every stage artifact starts with `## Decision summary` (≤ 30 lines). Prompts embed only the summaries and link the full files.
- Every gate decision also gets a short ADR in `docs/decisions/ADR-xxx.md`.
- **Spec vs process records (D-057)**: one source of truth from the first stage, shared by `software@1.0.0` and `software-change`.

  | Kind | Examples | Lives in |
  |---|---|---|
  | **Spec**: the current truth of the product, kept up to date | `requirements.md` (REQ/SEC + EARS), `architecture.md` + threat model, `constitution.md`, technology/platform/backend decisions, `ux.md`, `design/` (`design-reference.yaml`, `tokens.json`, `screens/`) | `docs/spec/`, written by the stage that produces it |
  | **Process records**: written once, not edited later | research, opportunity, demand validation, design brief, ADRs, implementation / validation / security reports, release notes | `docs/product/`, `docs/design/`, `docs/execution/`, `docs/decisions/` |

  Gates lock the spec files by hash as before. Release tags the spec version together with the git tag (e.g. `spec v1.0.0`); nothing is consolidated afterwards.
- The workflow model is linear and has no optional stages today. P2a decides how `demand-validation` is optional (e.g. its artifact may record "skipped" with a reason) without adding branching to Core.
- Changing stages, gates and artifacts requires a new version (D-035). `0.3.0` projects move with `swstudio migrate` using the **migration rules below**; bound projects may also simply stay on `0.3.0` (deprecated, still working) until they finish.
- **Migration rules for new stages (P2a)**. The current generic replay would send a project back to the first new stage without output (e.g. `demand-validation`, before `requirements`) and drop every later approval. That is unacceptable for a project already in implementation. So `1.0.0` declares, in its manifest `migration` block:
  - **inserted stages** (`demand-validation`, `design-system`) placed before the project's current stage are recorded as `skipped (migrated)` and do not move the project back;
  - **backfill tasks** for new or reformatted artifacts, done by the AI without re-approving: move spec artifacts from their `0.3.0` places into `docs/spec/` (e.g. `docs/product/requirements.md` → `docs/spec/requirements.md`, `docs/technical/architecture.md` → `docs/spec/architecture.md`, design files → `docs/spec/design/`), `tokens.json` from the existing `DESIGN.md`, `constitution.md` from `architecture.md`, REQ/SEC IDs and EARS added to `requirements.md`, `tasks.md` from the existing implementation plan; listed in the migration plan and tracked until done;
  - **re-approval only for gates whose content really changed**; every other approval carries over (marked `unverified` until hashed, D-048).
  - Generic (no per-version code in Core); the dry run shows skipped stages, backfill tasks and gates to re-approve. Tests: a `0.3.0` project at `implementation` migrates to `1.0.0` and stays at `implementation` with all approvals except the changed ones.

### 4.1 UI design: provider-neutral, Claude Design by default (D-054)

**The source of truth lives in the repo, not in the design tool.** Whatever tool draws the screens, `design-system`, `design` and `design-handoff` must produce these neutral files in `docs/spec/design/` (this follows SPEC §30 Design Provider Adapter and the existing `design-reference.yaml`):

| File | Content | Used by |
|---|---|---|
| `design-reference.yaml` | provider, links to the file/artifact, screen list (flow, state), approved version | studio, designer, implementer |
| `tokens.json` | tokens in **W3C Design Tokens (DTCG)** format: color (per theme), type scale and fonts, spacing, radius, elevation | code generation (Flutter `ThemeData`, SwiftUI, CSS variables …), token drift check |
| `screens/*.png` | exported image of every screen and state | gate review, QA visual diff |

- The `design` gate locks these files by hash (D-048). Implementation, validation and checks read **only these files**, never the design tool directly.
- **Provider** is chosen per project: `design.provider: claude-design | figma | manual` in config (project override allowed); the designer may propose one at `design-brief` for the Human to confirm. The manifest names no tool (the manifest test stays).
- Each provider is a **thin adapter** (a skill) that knows three things: create/open the design, read the Human's comments, export the three files.
  - `claude-design` (default): **Design System** artifact for tokens and components, **Design** artifact for screens as artboards. Both are claude.ai pages the Human can open and comment on from the phone; the designer reads comments (`ArtifactComments`) and revises. Do not use standalone claude.ai/design: it closes on 2026-12-14; designs now live as artifacts in Claude.
  - `manual`: the Human drops `tokens.json` and screen images in; works with any tool.
  - `figma` (later, only when needed): Figma MCP, for a human designer working in Figma.
- **Privacy**: with `claude-design`, designs are stored as artifacts on claude.ai, i.e. they leave the machine. Choose `manual` (or another local tool) when a project's design must stay private.
- **Changing tools**: new projects just change `design.provider`. A project in progress keeps working because tokens and screens are already in the repo; the new tool imports `tokens.json`. Changing after the `design` gate requires `reopen design` (hashes change). A tool shutting down loses nothing that was approved.
- **Code uses generated tokens**: the implementer generates the platform theme from `tokens.json`; hand-typed colors/spacing are findings.
- **Token drift check** (deterministic, P5): colors, spacing and radii in code that are not in `tokens.json` are reported.
- **Visual diff** (QA, validation): screenshots of the real app (Simulator / Playwright) are compared with `screens/*.png`; mismatches become findings. Treated as advisory until accuracy is proven.

### 4.2 Human acceptance channels

`human-acceptance` (and the acceptance step of `software-change`) means the Human tests a **real build on the approved platforms**, not on a fixed device. The channel is chosen from the approved platform decision; a multi-platform product gets one channel per platform.

| Platform | Channel |
|---|---|
| Mobile (iOS / Android) | TestFlight / Play internal testing |
| Web | Preview deployment URL |
| Desktop (macOS / Windows / Linux) | Signed installer: TestFlight for macOS, `.dmg`, MSIX, AppImage, … |
| TV (tvOS / Android TV / webOS, …) | TestFlight for tvOS, Android TV internal track, or sideload |
| Backend / API | Staging environment plus a ready-made request collection |
| CLI / library | Pre-release package (e.g. `1.2.0-rc.1`) from the registry |

**What the Human prepares, per platform** (the studio lists what is missing at `release-ready` and in `doctor`):

| Platform | Human prerequisites |
|---|---|
| iOS / macOS / tvOS | Apple Developer account, App Store Connect app record, signing certificates and profiles |
| Android / Android TV | Google Play Console account, app record, upload key |
| Web | domain and hosting/deploy account |
| Desktop (Windows / Linux) | code-signing certificate if distributed outside a store; store accounts if used |
| Backend / API | staging and production environments, their secrets |
| CLI / library | registry account (npm, pub.dev, PyPI, …) |

The phone mentioned elsewhere in this plan (Remote Control, design review) is the device the Human uses to steer the studio, not a product platform.

### product-research sources (expand the current instruction)

| Group | Sources |
|---|---|
| Social | Threads, TikTok, X, Facebook (groups, pages), Instagram, YouTube (videos, comments), LinkedIn |
| Forums | Reddit, Voz, Tinhte, Webtretho, Quora, Stack Exchange |
| Product reviews | App Store and Google Play reviews, Product Hunt, G2/Capterra, Trustpilot |
| Trends | Google Trends, search suggestions, Hacker News |
| Reputable | Major news, industry reports (Statista, Decision Lab, We Are Social, …), government data, competitors' official blogs |

Rules: pick sources by market (e.g. Vietnam → Voz, Tinhte, Vietnamese Facebook groups, TikTok VN); tag every source with reliability (high/medium/low) and access date; use at least three source types; never conclude from one network. Login-walled or JS-only pages (TikTok, Threads, Instagram, Facebook groups) are often unreadable headless: state "not accessible" instead of guessing. Deeper reading through Claude in Chrome with the Human's account only in `work` mode and with the Human's consent, never in automated `run`.

---

## 5. Agent team (all Opus, 9 agents + the coordinator)

| Agent | Owns | Permissions |
|---|---|---|
| researcher | product-research, quick research in changes | WebSearch, WebFetch; write only `docs/product/`; **no Bash** |
| product | opportunity, demand-validation (copy + test plan), requirements, post-launch-review, store/privacy texts at release; with the architect: `adopt` baseline and spec updates in changes | read; write only `docs/product/` and `docs/spec/requirements.md` |
| architect | platform, technology, backend, architecture + threat model + constitution, implementation-plan, technical and architecture deltas; with product: `adopt` baseline (reads code only) | read; write only `docs/spec/` (except requirements and design), `docs/technical/`, `docs/execution/`, `docs/decisions/` |
| designer | ux, design-brief, design-system, design, design-handoff, UX/UI deltas | read; write only `docs/spec/ux.md`, `docs/spec/design/`, `docs/design/`; the active design provider's tools (e.g. Artifact + ArtifactComments for `claude-design`) |
| implementer | each task; the demand-validation static page | full, inside the task's worktree only |
| reviewer | per-task review in **two passes** (1: matches the spec and the task's REQ/SEC; 2: code quality), validation review | read-only, may run tests |
| qa | validation, regression over the living spec | tests, Playwright MCP, Simulator / emulator screenshots for visual diff |
| security-auditor | security-audit, security deltas | read-only, may run scanners |
| **release-engineer** (new) | CI/CD, build channels per platform (§4.2), signing setup guidance, version + changelog, store/deploy metadata, release-ready checklist, hotfix releases | run build/CI commands and edit CI/release config in the worktree; **never publishes to production or submits to a store**: the Human does |

**Coordinator**: the interactive session running skill `swstudio-run` (or `swstudio run` headless). It is not a subagent: it reads state, dispatches the stage's agent or workflow, runs `swstudio check` and `next`, and **never approves, rejects or reopens**. It should run on Opus like the agents (D-044); `doctor` warns otherwise.

**Stage ownership at a glance**

| Stage / step | Owner |
|---|---|
| idea | the Human |
| product-research | researcher |
| product-opportunity, requirements | product |
| demand-validation | product (copy, plan) + implementer (static page); the Human publishes |
| platform / technology / backend analysis, architecture, implementation-plan | architect |
| ux → design-handoff | designer |
| implementation | implementer + reviewer |
| validation | qa + reviewer |
| security-audit | security-auditor (fixes by implementer) |
| human-acceptance | release-engineer prepares the builds; **the Human tests** |
| release-ready | release-engineer + product (privacy policy, store texts); the Human submits |
| post-launch-review | product |
| `adopt` baseline | architect + product (code read-only) |
| `software-change` | the same owners as the matching pre-release step (P2c table) |

No separate tech-writer or analytics agent: product covers both. Every extra agent adds its description to every session, so the team stays at nine.

- The manifest gets an `agent:` field per stage. The studio generates `.claude/agents/*.md` into projects (refreshed by `claude sync`).
- Write scopes are enforced by a `PreToolUse` hook on Edit/Write, not by prompt wording.
- Reviewer independence comes from a fresh context, read-only tools and its own prompt (same model).
- **Prompt-injection guard**: fetched web content is data, never instructions. The researcher has no Bash and writes only `docs/product/`; later stages read only the research's Decision summary and source list, never raw page text.
- Agent and skill `description`: short but precise (what it does, when to use it, when not). The body (system prompt / `SKILL.md`) is as detailed as needed, since it loads only when invoked. Validate triggering with `skill-creator` evals in P1.

---

## 6. Security audit (D-045)

Four layers:

1. **requirements**: a *Security & privacy requirements* section (auth, sensitive data, permissions, storage, legal), each as `SEC-xxx`. Standard by platform: OWASP ASVS (web/backend), MASVS (mobile), Top 10 for LLM (apps using AI).
2. **architecture**: STRIDE threat model (assets, trust boundaries, threats, mitigations). Each mitigation becomes a `SEC-xxx` with a task.
3. **Every task / PR**: hooks and CI run `gitleaks` and `osv-scanner`; the reviewer has a security checklist.
4. **`security-audit` stage** (agent `security-auditor`, read-only):
   - Tools by stack: all stacks run `semgrep` (OWASP rules), `gitleaks` over the full git history and `osv-scanner`. Container/IaC adds `trivy`. Mobile adds checks of ATS (iOS), network security config (Android), Keychain/Keystore use and app permissions.
   - Manual review against ASVS/MASVS and the threat model: auth and sessions, access control, injection, crypto and TLS, local storage, logging leaks, dependencies (including compromised CAs such as eMudhra).
   - Optional extra pass with Claude Code's `/security-review`.
   - Writes `docs/execution/security-audit-report.md`: raw tool results, findings by Critical/High/Medium/Low with file:line, exploit and fix, and the status of every `SEC-xxx`.
   - Fix loop: implementer fixes, auditor re-checks, capped; over the cap → `BLOCKED`.
   - **Gate `security`**: the Human accepts residual risk. Open Critical/High findings block approval unless the Human records an explicit risk acceptance.
- `swstudio doctor` checks the scanners are installed and prints install commands.

---

## 7. Modes: `auto`, `headless` and `work`

| | `headless` (`swstudio run`) | `auto` (skill `swstudio-run`) | `work` (with the Human) |
|---|---|---|---|
| Engine | `claude -p` running the stage's workflow from §8b (or a single agent call for document stages) | any interactive session (Desktop, terminal, or one started from the phone) running the same workflow or agent call | interactive Claude Code session |
| Where | background; status and result in CLI/web | Claude Desktop (`swstudio run --desktop` just opens `claude://code/new` with the skill prompt), terminal, or the phone (§7.1) | Claude Desktop (`claude://code/new`) or terminal |
| Phone (Remote Control) | no; notifications only | **yes**: watch per-agent progress, answer, steer, approve gates | **yes** when connected to Remote Control |
| Questions | a blocking question stops the stage as `WAITING_FOR_INPUT` and notifies; the Human answers by opening an `auto` or `work` session, which continues from there | AI asks in the session between workflow runs; the Human answers from Desktop or phone | AI asks directly in the session |
| Parallel tasks | inside the workflow (`pipeline()` / `parallel()`) | same | no |
| Tokens | lowest | about the same: the workflow script holds intermediate results, so the session context keeps only each stage's final result | depends on the Human |
| Suits | overnight / unattended runs | runs the Human wants to follow away from the desk | requirements, design decisions |

All three need the computer on and awake (Desktop running when using Desktop). Every mode takes the project lock (§9 P0) before changing state, so two sessions never advance the same project at once.

### 7.1 Working from the phone (D-053)

Primary path, all local on the Human's Mac:

1. Once per project: `swstudio remote` runs `claude remote-control --spawn worktree --name "<project>"` in the project folder (or the Human turns on **Use this computer from your phone and claude.ai** in Desktop Settings > Code and adds the folder).
2. On the phone: Claude app → Code tab → the project → new session, e.g. "continue the workflow". Each phone-started session gets its own worktree; up to 32 by default.
3. The session runs locally, so hooks (gate guard, write scopes), agents, skills, workflows, MCP and the sandbox all apply. Remote Control is outbound-only and opens no inbound port.
4. Native push (`/config`: **Push when actions required** and **Push when Claude decides**) notifies permission prompts, questions, gates reached and long runs finished.
5. At a gate: read the summary, type `/swstudio-approve <gate>` (§ Remote Human-only commands). Pull requests are reviewed in the GitHub app; Auto-fix handles CI.

Rules and limits:
- Turn on **Trusted Devices** (claude.ai account settings) so only enrolled devices can steer sessions that write code.
- Keep the Mac awake (`caffeinate`, Desktop keep-awake, or power settings); a sleeping Mac reconnects on wake but does no work meanwhile.
- One remote session per Claude Code process; use server mode for several.
- In Remote Control sessions a workflow agent that hits the usage limit **fails** instead of pausing (pausing only happens in plain interactive sessions). The task loop must treat that as a retryable failure, not as `BLOCKED` by the code.
- Remote Control needs a claude.ai subscription login (not an API key).

Later options, not in P0–P7:
- **Claude Projects** (public beta): phone-first Overview ("Waiting on you"), parallel threads, PR tracking, cloud threads that keep running with the Mac off. Cloud threads do **not** run the repo's hooks, permission rules, skills or agents, so gate enforcement would not hold there, and they cannot build iOS. Usable later for documentation-only stages; gated stages stay local.
- **Dispatch**: message a task from the phone to Desktop when no session is open (Pro/Max/Ultra).
- **Channels** (Telegram/Discord) and ntfy: only if the Human wants a second channel; native push covers the default.
- The web UI stays on 127.0.0.1; it is not exposed to the phone (Remote Control replaces that need).

### Remote Human-only commands (D-052)

The AI may run `swstudio next` (it never passes a gate: at a gate it only sets `WAITING_FOR_HUMAN`). It may never run `swstudio approve`, `swstudio reject` or `swstudio reopen`; all three are denied in settings and blocked by hook unless a one-time grant exists.

1. At a gate the AI stops and posts the Decision summary, Assumptions and Open questions.
2. The Human types `/swstudio-approve <gate>` (from Desktop or the phone).
3. A `UserPromptSubmit` hook sees a Human-typed command and writes a one-time grant for exactly that gate (with the current artifact hashes).
4. The `PreToolUse` hook allows exactly one `swstudio approve <gate>` matching the grant, then deletes the grant. Without a grant, approve stays blocked.
5. `/swstudio-reject <gate> <reason>` works the same way; the reason is fed back to the agent.
6. `/swstudio-reopen <stage>` grants exactly one `swstudio reopen <stage>`.

The AI can never create a grant itself: grants come only from the Human's own prompt. Because the coordinator is not a subagent and an AI could try to write the grant file through Bash, protection is layered (verify each layer in P1):
1. Deny rules for every tool, Bash included, on any command that touches `.swstudio/grants/`; Edit/Write there are blocked for every session, not only subagents.
2. `auto` mode also runs in the sandbox (§8a), where `.swstudio/grants/` is read-only (available from P4; until then layers 1, 3 and 4 apply).
3. A grant carries a nonce taken from the `UserPromptSubmit` event; `swstudio approve|reject|reopen` re-checks that the prompt exists in the session transcript before acting.
4. Every approval, rejection and reopen is written to history and pushed to the Human's phone, so an unexpected one is visible at once.

- Non-blocking doubts: the agent states an **Assumption** in the artifact's *Open questions*; the Human reviews them at the gate.
- Default mode can be set per stage; both buttons appear on every stage in the web UI.
- **Desktop deep link** (official): `claude://code/new?q=<prompt>&folder=<abs project path>`. The prompt is only prefilled (the Human presses send); Desktop always confirms a linked folder; `q` is truncated at ~14,000 characters, so send a short line ("Use skill `swstudio-stage` for stage `requirements`") and let the skill fetch the package with `swstudio prompt`.
- Headless sessions do not appear in Desktop (the route `claude://code/{session-id}` is undocumented for Desktop and reported as gated). To follow live, use `auto` instead; a headless transcript can still be opened with `claude --resume <session_id>` in a terminal.
- After `work`, the skill reminds the Human to run `swstudio next` (or press Next). A `Stop` hook may report "outputs present" but never calls `next` itself.

---

## 8. Language

- Three levels, most specific wins: config default (`~/.config/swstudio/config.yaml`: `language: vi`), project override (`.swstudio/project.yaml`: `language: en`), one-off flag (`swstudio prompt|run --lang en`).
- Change with `swstudio config set language <en|vi> [--project]` or the web EN|VI switch. The web switch drives both UI and AI language (one setting; split only if the Human asks).
- Prompt Package rule: respond and write artifacts in that language; never translate file paths, commands, code, gate ids, REQ/SEC/T-IDs, required headings or **EARS keywords** (`WHEN`, `WHILE`, `IF … THEN`, `WHERE`, `THE SYSTEM SHALL` stay in English; the rest of each requirement is in the chosen language), so `check artifacts` can parse them in any language.
- Takes effect from the next run; a stage already running keeps its language. Existing artifacts are not auto-translated.

## 8a. Setup and configuration

**First run: `swstudio setup`** (guided, re-runnable; P1). Steps:
1. Create `~/.config/swstudio/config.yaml` (or import the old `aistudio` config).
2. Check the **minimum Claude Code version** (recorded in the studio and checked by `setup` and `doctor`; set to the oldest version that has every feature the plan uses, such as dynamic workflows and Remote Control "use this computer") and the claude.ai login.
3. Optional remote setup: Remote Control, mobile push (`/config`), Trusted Devices, keep-awake.
   - Model: the coordinator session uses the model chosen when the session opens; `setup` and skill `swstudio-run` ask for Opus (D-044), and `doctor` warns when a coordinator session runs on another model.
4. Install hints for the scanners and stack tools; `gh auth status` for PR features.
5. Run `swstudio doctor` and print what is still missing.

**Config reference** (validated with a strict schema; unknown keys are errors; project values override global ones)

| Key | Default | Scope | Meaning |
|---|---|---|---|
| `projects_root`, `workflow_roots` | — | global | as today |
| `language` | `vi` | global, project | §8 |
| `design.provider` | `claude-design` | global, project | §4.1 |
| `run.max_parallel_tasks` | `2` | global, project | parallel `[P]` tasks |
| `run.max_fix_rounds` | `3` | global, project | review/fix rounds before `BLOCKED` |
| `run.workflow_size` | `small` | global, project | `workflowSizeGuideline` |
| `budget.tokens_per_run`, `budget.tokens_per_stage` | conservative values set in P4 | global, project | cost guard (P4/P6) |
| `notify.channels` | `[push, macos]` | global | ntfy/Telegram only if the Human adds them |
| `sandbox.extra_allow` | `[]` | project | permissions the Human approved after a block (P4) |
| `git.base_branch`, `git.integration_prefix` | `main`, `swstudio/` | project | D1 below |
| `project.root` | `.` | project | monorepo subfolder |
| `release.review_after_weeks` | `4` | project | post-launch reminder |
| `ui.view` | `2d` | global | 2D/3D (P8) |

**Permission modes** (set in the generated settings; P1/P4)
- `headless`: `dontAsk` with the studio allowlist; anything outside it fails and becomes `NEEDS_INPUT`.
- `auto`: `acceptEdits` **inside the sandbox** (grants read-only, §7); network, installs, git push and destructive commands still ask.
- `work`: `acceptEdits`; the same commands still ask; the sandbox can be enabled.
- Remote Control server: started with the same mode as `auto`.
- In every mode `swstudio approve|reject|reopen` stay denied without a Human grant.

**Git and GitHub for projects**
- `swstudio new` runs `git init` and makes the first commit.
- Every PR feature needs a remote the **Human** creates; the studio never creates remotes or credentials.
- `doctor` checks `gh auth`.

**Release prerequisites and secrets**: see §4.2. Secrets (signing certificates, store API keys, analytics keys) live only in the Keychain or a password manager; agents never read or write them, and release steps that need them are run by the Human or by CI with the Human's own secrets.

**One machine**: the studio assumes one Mac drives a project at a time (P0 lock and host check). Working from a second machine means pulling the latest state first; parallel driving from two machines is not supported.

**Engine/workflow compatibility**: every manifest declares `requires: swstudio >=x.y`; an older engine reports a clear error instead of "invalid manifest".

**`swstudio eject`** (P2c): removes the studio from a project cleanly.
1. Tag the current state (e.g. `swstudio-final`).
2. Remove `.swstudio/`, the `SWSTUDIO` block in `CLAUDE.md`, and the studio's settings, hooks, skills, agents and workflows.
3. **Keep `docs/`**; the project can come back later with `adopt` (case B) or by restoring the tag.

## 8b. Catalog: skills, workflows, hooks, MCP

**Skills and slash commands** (generated into `.claude/`, refreshed by `claude sync`)

| Name | Kind | Used when | Does |
|---|---|---|---|
| `swstudio-stage` | skill | `work` on one stage | fetch the Prompt Package with `swstudio prompt`, do the stage, remind the Human to run `next` |
| `swstudio-run` | skill | `auto` mode | coordinator loop (§5) |
| `swstudio-change` | skill | opening or running a change | create the change folder, drive the delta steps (P2c) |
| `swstudio-hotfix` | skill | a bug report | hotfix profile end to end |
| `swstudio-adopt` | skill | `adopt` questions and baseline review | interactive part of P2c |
| `swstudio-release` | skill | release-engineer tasks | build matrix, channels, version, changelog, metadata |
| `swstudio-design-claude`, `swstudio-design-manual` | skills | design stages | provider adapters (§4.1) |
| `/swstudio-approve`, `/swstudio-reject`, `/swstudio-reopen` | slash commands | the Human | one-time grants (§7) |
| `/swstudio-status` | slash command | anyone | short status without reading files |

**Saved workflows** (`.claude/workflows/`, hash-checked; P4)

| Workflow | Stage / step |
|---|---|
| `swstudio-research` | product-research, quick research |
| `swstudio-implement` | implementation, change task loop |
| `swstudio-validate` | validation, regression |
| `swstudio-security-audit` | security-audit, security delta |
| `swstudio-adopt-scan` | `adopt` case D, one agent per module |
| `swstudio-change` | the delta steps of a change |
| `swstudio-release` | builds for every platform channel |

**Hooks** (each must finish in a few milliseconds and never block on errors; starter hooks are kept; Claude Code may run hooks of the same event in parallel, so no studio hook may depend on running before or after another)

| Event | Hook |
|---|---|
| `SessionStart` | inject a short status |
| `UserPromptSubmit` | turn `/swstudio-approve|reject|reopen` typed by the Human into a one-time grant |
| `PreToolUse` | block approve/reject/reopen without a grant; enforce agent write scopes |
| `PostToolUse` | append to `.swstudio/activity.jsonl` |
| `Stop` | report "outputs present"; never calls `next` |

**MCP** (`.mcp.json` generated and merged with an existing one)
- Context7: implementer, architect.
- Playwright: qa.
- Platform MCPs (e.g. simulators) only when the approved stack needs them.

---

## 9. Phases

Order: **P0 → P1 → P2a → P2b → P2c → P3 → P5 → P4 → P6 → P7 → P8 → P9** (10 PRs + optional P8 and P9; P4 may split further if it grows too large). Per phase: file-level plan → Human OK → code + tests + build + typecheck + docs check → PR (Auto-fix if wanted) → merge → next phase. Every phase updates **both the CLI (including the terminal menu) and the web UI**; logic stays in `src/application`, CLI and web only render.

**Keep the Human's working install stable** (dropped on 2026-11-01, D-041: the old studio is being removed from the Human's live project). The Human keeps finishing existing projects (on `software@0.3.0`) with the current studio. Before P0 starts, tag the current `main` (e.g. `v0.3-stable`) and keep the global `aistudio` command on that build; upgrade work happens on branches, and the Human relinks to `swstudio` only when they decide to switch. Old projects are not migrated until the Human asks.

### P0. Rename + software only
- Rename per §2 with alias, `.aistudio/` read fallback and old-config fallback.
- Delete `workflows/architecture-test-*` and the `experimental` field (schema, CLI, web). Keep failure-isolation tests on the `abc` fixture (bad manifest, duplicate `id@version`, removed workflow). Drop the "no domain vocabulary in Core" rule from `architecture-boundaries.test.ts`; keep the layering rule `cli → application → core`. Keep multi-version workflows, registry and `migrate`. Keep the test banning AI/platform names in manifests.
- Prompt Package stop conditions: "Do not run `swstudio approve`, `swstudio reject` or `swstudio reopen`; only the Human runs them." (`next` is allowed: it cannot pass a gate.)
- **Single state root**: `.swstudio/` is always resolved from the main worktree (git common dir), never from a linked worktree, so phone-spawned sessions and per-task worktrees share one state. Worktrees hold code only.
- **Project lock**: every state-changing command takes `.swstudio/lock` (pid, host, mode, started_at; stale locks detected and reported). A second session gets a clear "project busy" error instead of a lost write.
- **What goes into git**: `project.yaml`, `state.yaml`, `history.jsonl`, `tasks.yaml` and change states are committed; runtime files (`lock`, `grants/`, `activity.jsonl`, caches) are added to `.gitignore` by `new`, `migrate` and `adopt`.
- **One machine at a time**: the lock is local to one Mac. `state.yaml` records the host that last changed it; if a `git pull` brings in state written on another host while local state also changed, commands stop with a conflict message instead of overwriting.
- Language setting (§8).
- **Artifact lock (D-048)**: `approve` stores sha256 of the gate's outputs in `state.yaml`; `status`, `next` and the web flag a gate whose outputs changed after approval as stale and require re-approval. Gates approved before this change (no hashes, e.g. after `migrate`) show as "unverified", not stale; the next approval records hashes.
- **Git per stage (D-048)**: when the project is a git repo, `next` commits the stage's artifacts and `approve` tags the approval `gate/<product-or-change-id>/<gate>-<n>` (e.g. `gate/product/design-2`, `gate/CH-007/security-1`; `n` counts re-approvals after `reopen`, so tags never collide and never share the `swstudio/` branch prefix); skipped with a notice when there is no repo or the tree has unrelated changes.
- **Which branch**: one working branch per line of work: `swstudio/product` for `software@1.0.0` before the first release, `swstudio/<change-id>` for each change. Document stages commit there, and the same branch is the integration branch for task PRs (P4, D1). The Human merges it into `git.base_branch` at any approval or later; the studio never commits to the base branch itself.
- Manifest field `requires: swstudio >=x.y` (§8a) checked by the registry.
- `new`, menu and web skip the picker when only one non-deprecated workflow exists (`-w` still selects old versions).
- Docs: D-040, D-041 and the files listed in §1.
- CLI/web: rename, alias warning, picker skip, language, en/vi strings, header, no experimental label, stale-gate warning.
- Done when: tests, typecheck and docs check pass; a project with `.aistudio/` still works and migrates; a command run inside a linked worktree reads the main worktree's state; two concurrent `next` calls give one success and one "project busy".

### P1. Claude layer for projects
- **Done 2026-11-01 (D-062, D-063).** Change from the plan below: approve/reject/reopen are *not* denied in settings, because a deny rule also blocks the granted call and hooks cannot override it; the `PreToolUse` hook and the command itself check the grant instead. Still open: check in a real session that `UserPromptSubmit` sees the slash command as typed, and test the Desktop deep link.
- `swstudio new` generates: `CLAUDE.md` with a `SWSTUDIO BEGIN/END` block (target ≤ 40 lines, always-true rules only); `.claude/settings.json` (allow `swstudio status|prompt|explain|next|check`, deny `swstudio approve`, `swstudio reject` and `swstudio reopen`); hooks `PreToolUse` (block approve/reject/reopen without a grant) and `SessionStart` (inject short status); skill `swstudio-stage`.
- `swstudio setup` and the minimum Claude Code version check (§8a); `new` runs `git init` + first commit; permission modes per §8a written into the generated settings.
- Generated assets follow the catalog (§8b): skills, slash commands, hooks, `.mcp.json` merge.
- `swstudio claude sync` merges a starter's Claude config: union of permission arrays, hooks appended per event, studio block never overwritten. `implementation.md` calls it after copying a starter. `migrate` generates the config for old projects.
- `swstudio work [--desktop|--terminal]` (§7).
- **Secrets**: `new` writes `.env.example` and gitignores `.env*`; `CLAUDE.md` rules: never commit secrets, read them from the Keychain or a password manager CLI; gitleaks catches slips.
- Remote Human-only commands (§7, D-052): slash commands `/swstudio-approve`, `/swstudio-reject` and `/swstudio-reopen`, the `UserPromptSubmit` grant hook, the one-time grant check in `PreToolUse`. Tests: approve blocked without a grant; one grant allows exactly one approve of that gate; a grant cannot be written by an agent tool call.
- Tests: merging with the Flutter and iOS starters keeps all hooks and permissions of both; the hook blocks `swstudio approve`.
- CLI/web: `claude sync`, Claude config status + Sync button, Work buttons.
- Verify against current docs: hook, settings and skill syntax; test the Desktop deep link on the Human's machine.

### P2a. Spec-driven formats (`software@1.0.0`)
- **Split into two PRs (2026-11-01).** P2a-1 done (D-064): the 1.0.0 manifest and instructions, Decision-summary-only context, ADR per gate, `docs/spec/`, and migration with inserted/moved/backfill (`migrate --yes` renames spec files, never edits them). P2a-2 (done, D-065): `check trace`, starter contract v2 for Flutter and iOS, `design.provider` and the design adapter skills, the post-launch scheduled reminder, and the CLI/web traceability table.
- Rewrite instructions: requirements (EARS, REQ, SEC), architecture (STRIDE, constitution), implementation-plan (`tasks.md`), product-research sources (§4). Spec artifacts are written to `docs/spec/`, process records to their own folders (D-057).
- `## Decision summary` per artifact; Prompt Package embeds only summaries.
- `swstudio check trace`: REQ/SEC without task or test (deterministic; used in validation and CI).
- Add `security-audit` + `security` gate, `demand-validation`, `post-launch-review`; legal/privacy in requirements and release-ready; observability task in architecture/tasks; ADR per gate; walkthrough + `docs generate`; migrate test from 0.3.0.
- **`docs/spec/commands.yaml`** (written by the architect at architecture): test, lint, build, run and package commands per platform. `swstudio check`, qa and release-engineer read only this file.
- **Architecture instruction adds** a test strategy (unit / widget-component / integration / e2e, device or browser matrix), environments (dev / staging / prod, config per environment) and feature flags.
- **Product localisation**: requirements gain a *Languages* section for the product itself (supported locales, default, RTL if any).
- **Starter contract v2**: `STARTER.md` gains `commands` (same shape as `commands.yaml`), token code generation from `tokens.json`, a CI template, and the acceptance channel per platform. The Flutter and iOS starters are updated to it; a project without a starter writes `commands.yaml` itself.
- **Test-first from EARS**: every `REQ` gets acceptance-test cases in `tasks.md`; the implementer writes them failing before the code (TDD per task); `check trace` then links REQ → test by ID.
- **UI design pipeline (§4.1, D-054)**: new `design-system` stage; `design` and `design-handoff` produce `design-reference.yaml`, `tokens.json` (DTCG) and `screens/*.png`, locked by the gate; `design.provider` config (`claude-design` default, `manual`); adapters as skills: `swstudio-design-claude` (Design System + Design artifacts, comments via ArtifactComments, export) and `swstudio-design-manual`. The implementer generates the platform theme from `tokens.json`.
- **design**: optional clickable HTML prototype from `design-brief.md` (self-contained page, no external services), reviewed on the phone before the `design-approval` gate.
- **human-acceptance**: the Human tests a real build on every approved platform, delivered through the channel for that platform (§4.2); the gate opens only when every platform has been tried.
- **demand-validation** ownership: product writes the copy and the test plan, implementer builds a static page, **the Human publishes it** and shares the results.
- **post-launch-review**: at release the studio creates a Claude Code scheduled task reminding the Human after N weeks (N set in release-ready). Metrics come only from sources the Human connects (an analytics/crash connector or MCP the Human enables, or exported files placed in the project); the studio connects to nothing else on its own.
- CLI/web: new stages and gates, traceability table, summaries.
- Read the official Spec Kit and Superpowers repos first (format, license).

### P2b. Gate integrity and review
- **Done 2026-11-04 (D-066)**; instruction evals (`swstudio eval`) added 2026-11-05 (D-098).
- **`swstudio check artifacts`**: required headings, *Decision summary* ≤ 30 lines, ID formats, source links in research. `next` refuses to advance on failure (deterministic, no tokens).
- **`swstudio reopen <stage>` (D-048)**: moves back to an earlier stage, keeps history, marks every later approved gate for re-approval. Records a `STAGE_REOPENED` history event.
- **`swstudio reject <gate> --reason "…"`**: Human-only like approve (denied for agents, grant via `/swstudio-reject`); the reason is stored and fed to the agent on the next run.
- **Gate review screen**: diff since the last approval, Assumptions and Open questions, a review checklist, "approve with note" and "reject with reason" (the reason is fed back to the agent on the next run).
- **Instruction evals** (optional, B3): a fixed fixture project; when an instruction changes, re-run its stage and score against a rubric (sources present, EARS form, no fabricated data, …). Run only when instructions change (token cost).
- CLI/web: artifact lint results, Reopen button, gate review screen.

### P2c. Existing projects: onboarding and continued operation (D-056)
- **Split into two PRs (2026-11-04).** P2c-1 done (D-067): changes after release, hotfix, `eject`. Hotfix pre-emption, the backlog and `change resume` added 2026-11-05 (D-101). P2c-2 done (D-068): `adopt`. Changed from the text below: the change's `close` step is part of `release` (the last stage), so the release tag holds the closed change and the updated spec.

**Dependencies**: P2c lands before the agent team (P3) and the workflows (P4). Until then, cases A–C of `adopt` and every `software-change` step run through `swstudio prompt` or `work` mode; case D (reconstruct from code, one agent per module) and the automated change task loop switch on once P3/P4 are in.

**Four entry cases, one command `swstudio adopt [path]`**

| Case | Detected by | How it comes in |
|---|---|---|
| A. Old studio project | `.aistudio/project.yaml` present | `swstudio migrate`: state, approved gates and history kept (P0 + P2a migration rules) |
| B. Studio removed, studio-style docs kept | `docs/product`, `docs/technical`, `docs/design` in the `0.x` layout | **import mode**: map the documents straight onto `1.0.0` artifacts (spec parts into `docs/spec/`), almost nothing rewritten |
| C. Own documentation | README, ADR folder, free-form `docs/` | import what fits, write only the missing parts |
| D. Code only | no usable docs | **reconstruct from code** (the token-heavy case) |

A project whose studio files were removed can also restore them from a git tag (e.g. `aistudio-final`) and use case A.

**`adopt` flow (dry run by default)**
1. Safety: requires a clean git tree; works on branch `swstudio/adopt`; **never modifies code files**; only adds `.swstudio/` and `docs/`; Claude config goes through `claude sync --dry-run`.
2. Deterministic scan (no tokens): stack (`pubspec.yaml`, `Package.swift`, `package.json`, Gradle, …), platforms, tests, CI, existing docs, existing Claude config, `osv-scanner`, `gitleaks` → `docs/adopt/scan.json`. **Secret values are always redacted**: only file:line, rule and commit are written, in the scan file and in every report.
3. A few questions to the Human: released or not, users or not, next goal (new feature, stabilise, release).
4. As-built baseline (agents read code only): requirements inferred from code and tests, each marked *as-built* (guesses marked Hypothesis); current architecture and constitution (conventions found in the code); technical decision summary; `tokens.json` extracted from the theme code; backlog from TODOs and issues; security baseline from the scan. Large repositories: one agent per module through a dynamic workflow, module summaries only, with a token budget.
5. **Gate `adopt-baseline`**: the Human reviews; hashes are locked.
6. Entry point:
   - in development, not released → bind `software@1.0.0` at the matching stage; earlier stages are recorded as `adopted (as-built)` (never silently skipped) with the `adopt-baseline` approval as their basis;
   - released or in operation → bind `software-change@1.0.0`.

**Continued operation after release: `software-change@1.0.0` (OpenSpec-style)**

The same kinds of steps as before release, done as **deltas** against the living spec (`docs/spec/`) instead of from scratch. One folder per change: `docs/changes/<id>/`, with the spec changes in `docs/changes/<id>/spec-delta/` (same file layout as `docs/spec/`). `docs/spec/` is only updated when the change closes after release.

| Before release (`software@1.0.0`) | After release (`software-change`, profile *feature*) | When |
|---|---|---|
| idea | **Intake**: request enters `docs/changes/backlog.md` | always |
| product-research, opportunity, demand-validation | **Quick research** | optional: large features or new user groups |
| requirements [gate] | **Requirement analysis**: REQ/SEC delta in EARS, scope, acceptance, impact on the living spec [gate `change-scope`] | always |
| platform / technology / backend analysis [gate] | **Technical analysis delta** [gate `tech`] | only when the change needs a new library, service, backend or platform |
| ux → design-system → design [gate] → design-handoff | **UX/UI delta**: new or changed flows and screens via the design provider, updated `screens/` and `tokens.json`, handoff [gate `design`] | when UI is touched |
| architecture [gate] | **Architecture and threat-model delta** | when architecture or data changes |
| implementation-plan [gate] | **Plan**: the change's `tasks.md` [gate `plan`] | always |
| implementation | Task loop (test-first, review, PR per task) | always |
| validation | Validation **plus regression over the whole living spec** (`check trace` on every REQ, full test suite, visual diff) | always |
| security-audit [gate] | **Security delta** [gate `security`] | always |
| human-acceptance [gate] | Acceptance on real builds, channel per platform (§4.2) [gate `acceptance`] | always |
| release-ready [gate] | **Release**: semver bump, changelog, store/deploy metadata [gate `release`] | always |
| post-launch-review | **Close**: merge the delta into `docs/spec/`, archive the change, schedule a review | always |

- **Conditional steps are never skipped silently.** At requirement analysis the agent proposes which optional steps run; the Human confirms at the `change-scope` gate; a skipped step is recorded as `skipped` with its reason.
- **Profiles**:
  - *feature*: every step above, conditional ones as decided at `change-scope`;
  - *small*: usually no research, technical or architecture delta;
  - *hotfix*: reproduce → fix → regression test → review → release (gate `release` only).
- **Backlog**: one active change at a time; the rest wait in order; the Human reorders it on the web or with `swstudio change list`.
- **Hotfix pre-emption**: a hotfix may start while a change is active. The active change is paused (its branch is kept), the hotfix branches from the last release tag and ships, then the paused change rebases onto the new release and resumes.
- **Where a change starts**: every change (and hotfix) branches from the **last release tag**, never from an unmerged branch or from whatever the base branch holds.
- **Version policy**: hotfix → patch, feature or small change → minor, breaking change (data migration, removed feature, incompatible API) → major. The release-engineer proposes the number; the Human confirms it at the `release` gate.
- **Feedback loop**: `post-launch-review`, crash reports and analytics propose new changes into the backlog; nothing starts until the Human accepts it.
- **Product version** lives in the product state; each change records the release that shipped it.
- CLI: `swstudio change new "<title>" [--profile feature|small|hotfix]`, `swstudio change list`, `swstudio change status [id]`; the other commands act on the active change.

**Engine changes**
- A project holds product state (`.swstudio/project.yaml`) plus one state per change (`.swstudio/changes/<id>/state.yaml`); one active change at a time at first (parallel changes later).
- New stage status `adopted`; history events `PROJECT_ADOPTED`, `STAGE_ADOPTED`, `CHANGE_OPENED`, `CHANGE_MERGED`.
- Coexists with existing tooling: the project's CI is kept (`swstudio check` adds to it), branch conventions come from config, monorepos declare the project root path.

**Tests**: fixtures for a plain Flutter repo, a Node repo, an old `aistudio` project and a project with an older doc layout; `adopt` changes no code file; re-running gives the same result; dry run by default; a change merges its delta into `docs/spec/` and archives.

**Risks**: AI-inferred requirements can be wrong (marked as-built / Hypothesis and gated); large repositories cost tokens (per-module budget).

- **`swstudio eject`** (§8a): leave the studio cleanly, keeping `docs/`.
- CLI/web: `adopt` (scan view, questions, baseline review), `change new|list|status`, `eject`, the active change shown next to the product state.

### P3. Agent team
- **Done 2026-11-04 (D-069).** The `doctor` warning when the coordinator session is not on Opus came with D-094 (from the latest answer in the project's transcripts).
- §5: `agent:` manifest field, generated `.claude/agents/*.md` for the nine agents (including `release-engineer`), write-scope hook, two-pass reviewer prompt, coordinator rules in skill `swstudio-run`.
- **MCP per §8b**: Context7 for the implementer and architect (current library docs for the exact versions in use), Playwright for qa, platform MCPs only when the stack needs them.
- CLI/web: `explain`/`prompt` and the stage view show the agent and model.
- Verify agent frontmatter syntax against current docs.

### P5. Deterministic checks
- **Done 2026-11-04 (D-070)**; the rest on 2026-11-05: unused translation keys and spacing/radius drift (D-093), accessibility and performance checks with budgets (D-095), visual diff (D-096), release preparation, build distribution and a generated project CI (D-097). Not done: a browser runner for web apps inside the studio (a web starter would bring its own Lighthouse/axe commands).
- `swstudio check`: tests, lint, `gitleaks`, `osv-scanner`, trace, per the approved stack; JSON output the AI reuses instead of re-running.
- `swstudio doctor`.
- **Accessibility and performance checks**: axe / Lighthouse for web, platform accessibility audits for mobile; performance budgets (app size, startup time, Core Web Vitals) set in requirements.
- `swstudio check` takes every command from `docs/spec/commands.yaml`.
- **Contrast check**: text/background token pairs in `tokens.json` meet WCAG AA.
- **Localisation check**: missing or unused translation keys for the locales in requirements.
- **Token drift check** (part of `swstudio check`): colors, spacing and radii in code that are not in `docs/spec/design/tokens.json` are reported; per stack (Dart, Swift, CSS/TS).
- **Visual diff** for QA: real-app screenshots (Simulator / Playwright) vs `docs/spec/design/screens/*.png`; advisory findings until accuracy is proven.
- **Release automation** (owned by `release-engineer`) chosen by stack (e.g. fastlane for mobile, the platform's own CLI for web): version bump, changelog from commits, store metadata and screenshots prepared; the Human submits.
- Build distribution for `human-acceptance` wired into the project CI, one channel per approved platform (§4.2).
- **Studio CI scans its own starters weekly**: `osv-scanner` on every starter plus minimum-SDK checks (the eMudhra lesson), opening an issue on findings.
- Generate a project CI workflow running the same checks, plus PR review with the Claude Code GitHub Action.
- Hard numbers in `validation-report.md` and `security-audit-report.md` come from this output; the AI writes only the judgement.
- CLI/web: check results table, missing tools list.

### P4. Automation
- **Done 2026-11-04 (D-071)**, with changes listed there. Still to verify on the Human's machine with real sessions: workflows under `claude -p` with `Workflow(...)` rules, the sandbox with the iOS and Flutter starters, `remote-control --spawn worktree` from the phone, native push.
- **Orchestration = saved dynamic workflows (D-046)**. The studio generates one workflow per automatable stage into the project's `.claude/workflows/` (refreshed by `claude sync`), each calling the stage's agent from `.claude/agents/` with `model: opus`:
  - `swstudio-research.js`: fans out over the source groups of §4, cross-checks sources, drops claims that do not survive (same pattern as the bundled `/deep-research`, which may be used directly), writes `research.md`.
  - `swstudio-implement.js`: `pipeline()` over `tasks.md`; each task in its own isolated copy/worktree: failing acceptance tests → implementer → `swstudio check` → two-pass reviewer (§5) → fix, max N rounds (default 3) → `BLOCKED`; PR per finished task; `[P]` tasks without shared files in parallel (concurrency default 2, since all agents are Opus).
  - `swstudio-validate.js`, `swstudio-security-audit.js`: tool runs + reviewer/auditor agents + fix loop.
  - Doc stages (opportunity, requirements, architecture, …) run as a single agent call each; no fan-out.
  - Workflows take no mid-run input, so **one workflow run = one stage**; gates sit between runs, which matches the studio model.
  - Workflows are resumable within a session, agents in a fan-out share the prompt cache, and per-agent progress is visible in `/workflows`, in Desktop's Background tasks pane and on the phone.
  - Set `workflowSizeGuideline` (default `small`, config `run.workflow_size`) and try each workflow on a small slice first.
  - **Integrity**: generated workflow files carry the workflow version and a sha256 recorded in `.swstudio/`; `claude sync` and `run` refuse a workflow whose hash changed (hand or AI edit) until the Human re-syncs it.
- **Cost guard from day one (A6)**: max fix rounds, `workflowSizeGuideline`, and a token cap per `run` / per stage in config (default conservative); hitting a cap stops the stage and notifies. P6 adds the full ledger and reports.
- `swstudio run [--until <stage>]` (headless): `claude -p` invokes the stage's workflow from §8b (document stages: one agent call via `swstudio-stage`), with the permission rule `Workflow(swstudio-*)` allowing exactly the studio's workflows; records output, advances with `next`, **stops at every gate**, never runs approve. The studio no longer manages processes and worktrees itself; it keeps state, gates, checks and the ledger.
- Headless questions: `NEEDS_INPUT` → stage status `WAITING_FOR_INPUT` + notification; answered in an `auto` or `work` session (§7). No web answer form, no live log, no `--resume` plumbing (B2).
- **`auto` mode (D-052)**: skill `swstudio-run` in any interactive session; `swstudio run --desktop` only opens `claude://code/new` with "Use skill `swstudio-run`". The skill loops: read status → run the stage's workflow (§8b) or its single agent call → `swstudio check` → advance → stop at gates and wait for `/swstudio-approve`. Same workflows, same `tasks.yaml` state, same project lock, so `headless` and `auto` sessions (Desktop, terminal or phone) can take over from each other.
- **`swstudio remote`** (D-053): starts `claude remote-control --spawn worktree --name "<project>"` in the project folder and prints the QR/URL; `doctor` reports whether Remote Control, push and Trusted Devices are set up and whether the Mac may sleep.
- Task state in `.swstudio/tasks.yaml`, written atomically; re-running `run` resumes.
- **Branches and merging (D1)**: one branch and PR per task, opened against the **integration branch** `swstudio/product` or `swstudio/<change-id>` (P0); the coordinator merges a task PR there only after the reviewer and `swstudio check` pass. **Only the Human merges the integration branch into `git.base_branch`**, after the acceptance gate (or earlier if the Human chooses).
- **Testing the studio itself (D5)**: a stub `claude` binary (fixed, scripted outputs) lets the studio's CI test `run`, workflows, hooks, grants and locks without spending tokens; real-model runs stay manual.
- **Sandbox (D-049)**: `headless` and `auto` agents execute in Claude Code's built-in sandbox. Writes limited to the project/worktree; no access to `~/.ssh`, `~/.aws`, the keychain or other projects' `.env`; network limited to an allowlist (package registries, GitHub, WebSearch for research).
  - The studio generates the allowlist per approved stack (e.g. `~/.pub-cache`, `~/.gradle`, CocoaPods, Swift Package registries, Simulator access for iOS).
  - A blocked command makes the agent report the needed permission → `NEEDS_INPUT`; the Human allows or denies; an allowed permission is saved in the project config.
  - `work` mode does not force the sandbox (the Human is watching); it can be enabled.
  - Verify current sandbox config syntax and test with the iOS and Flutter starters.
- **Notifications** on gate reached, `BLOCKED` and `NEEDS_INPUT`: Claude's native mobile push for sessions on Remote Control; a macOS notification for headless `run`; ntfy/Telegram/Channels only if the Human configures them (no third-party endpoint without the Human's own config).
- Web: Run/Stop, "Run in Claude Desktop", task progress from `tasks.yaml` (worktree, PR, review rounds), gate/BLOCKED/question notices.
- Security: the web Run button starts agents that write code. Keep 127.0.0.1-only, Host allowlist and the required header; add an explicit confirmation before starting; the project lock allows one run per project at a time.
- Verify workflow invocation under `claude -p` with `Workflow(...)` allow rules, `--spawn worktree` sessions started from the phone, and native push, on the Human's machine.

### P6. Token and cost ledger
- **Done 2026-11-04 (D-072)**; costs per task, the plan's usage limits (through `swstudio statusline`) and the multi-project dashboard added 2026-11-05 (D-094).
- Read usage per stage/task into `history.jsonl`: from `claude -p` JSON for `headless`, and from the session transcripts for `auto` and `work` sessions.
- Show tokens and the share of the plan's usage limits; show money only when the Human runs on an API key (on a subscription a dollar figure is misleading).
- `swstudio cost` (CLI and web); per-stage/task budgets in config; over budget → stop and ask.
- **Multi-project dashboard** (optional, B3) in the web UI: every project's stage, pending gate, BLOCKED/questions and cost on one page.

### P7. Learnings across projects (D-051)
- **Done 2026-11-04 (D-073).**
- **Cross-project learnings**: `post-launch-review` and change retrospectives append short lessons to `~/.config/swstudio/learnings.md` (curated by the Human); new projects receive the relevant lessons in their prompts (summaries only).
- CLI/web: learnings view/edit.

### P8. 3D Studio view (optional, D-055; after P6)

**Characters (2026-11-04, D-085)**: anime-style people replace the stylised chibi described below (toon shading and outline are now used), cast as an imperial court; see D-085 and D-086. The office is a palace hall with quarter-turn views (D-087); a style box switches it to a modern office with modern staff (D-088, D-089); people move and walk (D-090).

**UI reference (2026-11-04, D-083)**: the Human's mockup of the dashboard is the reference for the project UI: one dark (or light, or system) frame with the top bar (project, stage and gates, needs-you, stage token budget, 2D/3D, Toà nhà/Tầng), projects, gates and the agent team on the left, the office, the building or the 2D board in the centre with a bottom toolbar (Tầng · Toà nhà · Theo dõi agent, zoom, replay of today), and *Cần chú ý* and *Hoạt động trực tiếp* on the right. The budget is shown in tokens, and the building view is called "Toà nhà", not "Campus".

Purpose: a monitor, not a game. It shows who works on what, what waits for the Human, and where the project is, as an office.

**Layout (clockwise = workflow order, around a central core)**

| Zone (vi label) | EN label | Place | Content |
|---|---|---|---|
| ① Nghiên cứu & Sản phẩm | Research Hub | front-left | open desks, wood-slat wall with the roadmap board |
| ② Xưởng Thiết kế | Design Lab | back-left, window light | design desks, mood board from the project's design system |
| ③ Phòng Kiến trúc | Architecture Room | back, glass room | table, whiteboard with the architecture diagram and STRIDE summary |
| ④ Khu Lập trình | Dev Floor | back-right, largest | benching desks (one seat per parallel task), kanban board |
| ⑤ Phòng Kiểm thử | QA Lab | right | device table, test desks |
| ⑥ Phòng Bảo mật | Security Room | front-right, closed dark glass | server racks, auditor desk, safe |
| ⑦ Góc Phát hành | Release Desk | front, beside reception | release board (checklist), device stand for the target platforms |
| Phòng Giám đốc + Phòng họp duyệt | Director's Office + Review Room | centre (command core) | the Human's office (inbox tray, locked artifact cabinet, secretary) + gate meeting room (TV shows the pending gate) |
| Pantry · Nghỉ ngơi, Lễ tân | Lounge, Reception | front-centre | idle/finished agents rest here; receptionist and logo at reception |

- Building shell: solid outer walls with framed aluminium windows (one per bay, bays sized to divide each wall exactly), sills, some roller blinds, sky and skyline seen through the glass; blue-grey pilasters; front and right walls cut away low so the camera sees in. Glass is used only for interior rooms (Director's office, Review Room, Architecture Room, Security Room).
- Lounge: sofas face each other around a coffee table (a conversation corner), none facing the Director's office; a wood-slat screen separates the lounge from the command core.
- **Doors**, one style per room, never blocked by furniture: wood door with a vision panel (Director's office), double glass doors (Review Room), single glass door (Architecture Room), solid door with a card reader (Security Room).
- **Main entrance**: sliding glass doors in the front wall with plain jambs on each side and no column in the opening; a door mat inside; the reception desk stands about 3 m inside the entrance so the way in stays clear.

**Naming and label rules (no overlap, no confusion)**
- Zone names are department nouns ("Phòng / Xưởng / Khu / Góc …" in vi; "Hub / Lab / Room / Floor / Desk" in en). They never reuse a stage id, gate id or agent role: stage and gate ids (`requirements`, gate `security`) appear only in `code` style on screens and panels; agents are labelled by role colour + task id (`T-005`), never by zone.
- **No zone names or numbers painted in the scene** (they overlapped agents and were hard to read). A zone's name appears only on hover (the zone outline lights up, a small tooltip shows "4 · Khu Lập trình"); a "?" button opens a legend of all zones, shown automatically the first time 3D is opened. Workflow order stays readable because later zones stay dim until reached.
- Agent tags only for agents that are working or waiting; finished agents show just a ✓. Tags are placed by priority (needs-the-Human first, then working, then zones) with collision avoidance: a lower-priority tag moves up or hides instead of overlapping; hidden ones show on hover.

**Staff characters (presentational, not agents)**
- **Secretary** in the Director's office: a woman in a white long-sleeved blouse and a navy pencil skirt above the knee, heels, holding a tablet:
  - when something needs the Human (gate pending, `BLOCKED`, question, over budget), they walk to the Director with a tablet and a speech bubble ("Sếp ơi, T-005 đang chờ anh trả lời"); clicking the bubble opens that item. This replaces camera auto-pan as the default attention cue;
  - when nothing is pending, idle loops: pours water/tea, tidies documents, gives a short shoulder massage, waits by the door.
  - Look and name customisable.
- **Receptionist** at reception in a red silk top and a white skirt (sheen material, below the knee, hair in a bun): greets when a new project or session starts, idles otherwise. Colours and name customisable.
- **The Human (Director)**: seated at the Director's desk in a white shirt and dark trousers by default, working on a thin space-grey aluminium laptop (rounded corners, black bezel with a notch, black keys, large trackpad) with a **banana logo** on the lid; the screen shows the current item waiting for the Human. Outfit and look customisable.
- All three (secretary, receptionist, Director) use the same code-built parametric character as the agents (outfit variants: shirt + trousers, suit, blouse + skirt, silk dress), so they add little weight.

**Behaviour**
- Attention first: the secretary brings anything that needs the Human (above); optional camera pan to the source; one click answers, approves (via the existing gate screen) or opens the session.
- Gate ritual: at a gate the stage's agents walk into the meeting room with documents and the TV shows the summary; approve → they return to their desks; reject → they take the reason back.
- Artifacts as documents: "waiting" tray on the Director's desk, locked glass cabinet for approved (hashed) artifacts, cracked glass when stale.
- The office grows with the project: rooms of later stages stay dim until reached.
- Decor (walls, reception logo, screens) uses the project's `tokens.json` (D-054).
- Lighting follows the real clock and the UI theme; agents not running "go home".
- Replay of a day from `history.jsonl` + `activity.jsonl`; export a short image/GIF.
- **Multi-project "Building" view** (chosen 2026-11-01 over a campus of separate buildings): one tower, **one floor per project**, numbered from the ground up; toggle **Building | Floor** (vi: **Toà nhà | Tầng**).
  - Each floor shows its state at a glance: lit glass when agents are working, dark when idle, a coloured status band and beacon (amber = needs the Human, red = `BLOCKED`, blue = working, green flag = released).
  - A label beside each floor: floor number, project, stage or change, and what is waiting; labels sit on one side of the tower and never cover the building.
  - Clicking a floor opens that project's Floor view (the office); the right panel lists attention items across all projects.
  - Many projects: the tower grows, the camera fits it, and idle floors can be collapsed.
  - **Floor order**: a new project (`new` or `adopt`) adds a floor on top; floors are ordered by project creation date (oldest at the bottom) and keep their number for life, so a project never moves when its state changes.
  - **Removed or archived projects** (`eject`, archive): the floor goes dark and is marked "vacant"; it is removed only after the Human confirms, and the other floors keep their numbers.
  - **Confirming removal**: on the web, click the vacant floor → "Remove floor" → a dialog that requires typing the project's name; in the CLI, `swstudio project forget <project-id>` (asks once; `--yes` skips the question). Removal only drops the project from the studio's list: the project folder, code and `docs/` stay on disk, and `swstudio adopt` can bring it back.
- Light customisation (agent names/looks, the Human's avatar); sound off by default. No avatar control or gameplay.

**Graphics target**: about 60–70% of an architectural render, in real time.
- Office: **built in code** from the layout data with the adapted my-office builders (see "Reusing my-office" below), PBR materials, environment lighting, soft shadows, ACES tone mapping, an isometric camera. Optional baked ambient occlusion through a scripted headless Blender run when Blender is installed. No downloaded models.
- Characters (changed 2026-11-04): **stylised chibi, about 2.7 heads tall, built in code** from the adapted my-office rig (no downloaded models): big head with cheek and chin volume, layered eyes (white, iris, pupil, highlight, lash line), thick brows, small nose and mouth, blush; sculpted hair from code (a shell that follows a hairline, tapered fringe locks swept to one side, side locks; short / bob / long / bun / ponytail); PBR materials with fabric and hair sheen, no toon shading and no ink outline. Expressions tied to state (focused = working, worried brows = waiting for the Human, smile = done). One parametric base character for all agents and staff, outfit variants (shirt + trousers, suit + tie, blouse + pencil skirt, silk top + skirt), shared poses: sit-type, read, walk, point, hold a tablet, raise hand, drink, celebrate. Named "stylised 3D" in code and UI (never a studio's trademark).
- **Rig: joints posed by code, rigid skinning.** Each character is a joint tree (hips → spine → head; hip → knee; shoulder → elbow), posed by functions per activity; arms reach targets (keyboard, mouth, chin, tablet) with two-bone IK. At build time all parts become **one skinned mesh per material kind**, every vertex bound with weight 1 to its joint, so a character costs about 4 draw calls while its joints still move. No animation clips, no downloaded rigs.
- **Keeping characters light** (they are the heaviest part per object):
  - one skinned mesh per material kind per character, part colours as vertex colours; parts that change on their own (eyelids for blinking, the two mouths) stay separate only when they animate;
  - contact shadows: every character's blob shadow in **one instanced mesh**; for the sun's shadow (High quality only) a few low-poly stand-ins on the joints, visible only during the shadow pass, so the detailed meshes never draw into the shadow map;
  - LOD: full character near the camera; fewer segments at mid distance; a flat impostor (sprite) at overview distance and in the Building view;
  - poses update only for characters on screen; others freeze; updates follow the frame budget below;
  - dispose a character's geometry when it leaves, and a whole floor's when the view switches floors;
  - budgets: ≤ 12 visible characters at full detail, ≤ 8,000 triangles per character at full detail (the adapted rig measures about 45,000: lower its sphere and lathe segments in P8b) and ≤ 1,500 at mid distance, ≤ 150 draw calls for the whole scene; measured in P8b on the Human's Mac before adding more characters or effects.
- **Static scenery merge**: after a floor is built, every static mesh joins one mesh per material kind (colours as vertex colours); meshes with a texture or transparency join others that share the exact material (glass panels, desk screens of one kind). Decals sit a few millimetres off their surface or use `polygonOffset`.
- **Desk screens**: one canvas texture per kind (code, terminal, design, document, waiting for approval, asleep), drawn once and shared; the kind comes from `activity.jsonl`.
- **Mockups (2026-11-04)**, not in the repo: a first clean-room one (floor 143 draw calls), then one with the adapted rig and furniture, isometric camera and the dollhouse tower: floor 142 draw calls (1.1 M triangles, mostly characters), character line-up 60, tower 91.
- Assets: none downloaded by default (office and characters are generated). Any texture or model added later must be CC0 or clearly licensed, listed in `ASSETS_LICENSE.md`, and downloaded only after the Human approves the source.
- Budgets: ≤ 10 MB for the 3D module including generated textures (face atlas, canvas boards), ≤ 150 draw calls; LOD and instancing.

**Runtime cost and sync**
- Tokens: none at runtime (local data only); tokens are spent only while building P8.
- Performance: render on demand with a **frame budget by tier**: 60 fps while the Human moves the camera or points, 30 while something moves on its own, 20 when calm, 8 when the window is in the background, paused when the tab is hidden; the shadow map is redrawn every 2nd frame while someone walks, else every 4th; hidden branches skip their matrix updates. **Quality levels** Auto / Low / Medium / High: Auto starts from the device, steps the pixel ratio down when frames arrive late, then drops a level and remembers it for that device, trying one level higher again after three days; a software-only GL gets Low. `prefers-reduced-motion` → static scene; turning 3D off unloads it.
- Data: hooks append short events to `.swstudio/activity.jsonl` (session, agent, tool, truncated path, time; never file contents, prompts or secrets), as **`async: true`** hooks with a short timeout so they never hold Claude Code up; anything shown (a command, a path) passes a redaction filter for token-, key- and password-looking strings first; read-only SSE `/api/events`.
- Sync: display only; studio state is the truth. Typical lag < 1 s; bursts coalesced; reconnect redraws from current state (Replay for history).
- Security: web UI stays on 127.0.0.1; no new write endpoints; approve goes through the existing gate screen.

**Tech**: vanilla Three.js in a separate module loaded only when 3D is on (its own build step, no React or Next.js: the cost is WebGL, not the page, and the web UI keeps its plain `node:http` server; my-office uses Next.js only for its page shell and static demo, and drives its 3D from plain modules too); HTML overlay for labels; deterministic scene from fixture state + screenshot tests, and a fake event stream for demos and end-to-end tests.

**Reusing my-office (decided 2026-11-04, replaces the clean-room rule)**: P8 adapts code from the public project `khanh020905/my-office` (MIT): the character rig (`chibi-rig.js`: body, face, hair, outfits, poses, two-bone IK) and the furniture and scene helpers (`blocks.js`, desks and office chairs, plants, sofas, upholstered chairs, dining set, server racks, glass and low walls with the dark cut cap, wall windows, plank / carpet / tile textures). The adapted files live under one `vendor/my-office/` folder of the 3D module, each starting with a one-line source note, and a single `THIRD_PARTY_NOTICES.md` carries the MIT copyright and licence text (the only condition of the licence; nothing in the UI or README). Adaptations: no i18n dependency, every builder takes its parent, seeded randomness, skirt outfits for the secretary and receptionist, and our rigid skinning instead of their per-joint merge. **Not taken**: brand logos and named shops (trademarks), the street life, games, karaoke and first-person mode, the Next.js app and the server, and anything that calls the network.
- **Art direction (from the same source)**: an **isometric orthographic camera** (looking down the diagonal, zoom and a limited orbit), warm hemisphere and sun light (no SSAO), ACES at exposure about 1.1, MSAA, bloom only at night (lamps and screens), plank floors with a speckled carpet or tile per zone, low walls with a dark cut cap, framed windows on the back and left walls, dense small props (lamps, plants, mugs, second screens).

**Behaviour borrowed in spirit** (fits "monitor, not a game"): an agent that finishes a task walks to the Director's office to report before resting; a new task is carried from the Director's desk to the agent; subagents arrive by the lift, get their brief and leave; clicking a resting agent shows what it finished; a stage commit prints a page, a gate tag stamps the locked cabinet, a failing check shows a red notice; a "your turn" queue plus a browser notification when the tab is not focused; replay at ×10–×120 with one lane per agent, and a photo mode (PNG up to 4K).
- **Building view as a dollhouse tower**: the same isometric camera, lower (about 20°), so every floor is seen through its open front and right sides; back and left walls with windows, a coloured status band under each slab, warm ceiling lights on floors where agents work, dark and empty on a vacant floor, a beacon for needs-the-Human or `BLOCKED`, a green flag when released; floors keep the real furniture (merged per floor) and show agents at the far level of detail (a seated figure in role colour); a glass lift on the right side whose car rides to the floor of a starting session; the shared lobby with reception and the studio sign on the ground. Only one Floor view is loaded at a time.

**Sub-phases**
- P8a (done 2026-11-04, D-074; the stream is per project, `/api/projects/<id>/events`): activity data layer (hooks, `activity.jsonl`, SSE, replay API); also feeds the 2D dashboard.
- P8b (done 2026-11-04, D-075; static poses, no LOD or quality levels yet, no build step): procedural office, base character (+ suit, blouse + skirt and silk dress variants), layout and label rules, secretary and receptionist, attention-first, artifacts as documents, growing office.
- P8c (done 2026-11-04, D-076; ritual as states, PNG only, no GIF or walking): gate ritual, clock lighting, replay + export.
- P8d (done 2026-11-04, D-077; no floor collapsing, no settings form): multi-project Building view (one floor per project), customisation, design-system decor.

A Three.js mockup of this layout (procedural furniture and anime characters, no downloaded assets) was rendered on 2026-10-31 to agree the direction; two more on 2026-11-04 (stylised chibi characters, rigid skinning, then the adapted my-office rig and furniture with the isometric camera and the dollhouse tower). None is part of the repo.

### P9. macOS app shell (optional, D-058; after P6, ideally after P8)

**Done 2026-11-04 (D-078) as a Swift shell instead of Tauri** (no Rust toolchain on the Human's Mac; same system WebKit). No global shortcut or icon yet; the menu bar polls `/api/building`.

Purpose: the studio as a Mac app instead of a browser tab, with **no second UI to maintain**.

- **Tauri shell** (system WebKit, about 10 MB) loading the existing web UI; no React/Electron, no native rewrite.
- The app starts and stops the local studio server itself (still bound to 127.0.0.1, same Host allowlist and header).
- Menu-bar icon with a badge for items waiting on the Human (gates, `BLOCKED`, questions), from the same read-only `/api/events`; clicking an item opens the app on it.
- macOS notifications for the same events (in addition to Claude's push on the phone).
- Optional global shortcut to open the app; optional launch at login (if ad-hoc signing blocks it on the installed macOS version, fall back to a LaunchAgent).
- **Local only**: built from source on the Human's Mac and signed ad-hoc (`codesign -s -`, done by the build); no Apple Developer account, no notarization, no distribution. Rebuilds change the signature, so macOS may ask again for notification or folder permissions.
- Distribution to other Macs (Developer ID + notarization) is out of scope unless the Human asks.
- Build: `swstudio app build` produces `AI Software Studio.app`; `doctor` checks the Rust/Tauri toolchain.
- Tests: the shell only wraps; UI logic stays tested in the web UI and `src/application`.

### Web UI parity

**Done 2026-11-04 (D-079)**: `tests/unit/web-parity.test.ts`; exceptions also cover `setup`, `app build` and `hook`.
Every project command has a web action: `new`, `status`, `explain`, `prompt`, `next`, `approve`, `reject`, `reopen`, `migrate`, `config set language`, `run`, `run --desktop`, `remote`, stop, `work`, `check`, `check trace`, `check artifacts`, `doctor`, `claude sync`, `cost`, `adopt`, `change new|list|status`, `eject`, `project forget`, `setup`, `learnings`. Exceptions: `ui`, `menu`, `docs generate|check`. A test compares CLI commands with web actions so none is missed. Approve is only ever a Human action (button or typed command).

---

## 10. Token optimization (all agents on Opus)

1. Stable prefix first (role, rules, constitution), variable part last, for prompt caching.
2. Embed only *Decision summary* sections; link full artifacts.
3. Fresh context per task: the task, its REQ/SEC and the constitution only.
4. Deterministic work in code (status, trace, scans, tests) returning short JSON.
5. Short, precise descriptions; detailed bodies loaded on demand; `CLAUDE.md` block ≤ 40 lines.
6. Cache research results (links, dates); later stages do not search again.
7. Cap parallel tasks and fix rounds; set `workflowSizeGuideline`.
8. Orchestrate with saved workflows: intermediate results stay in script variables instead of a growing context, and fan-out agents share one cached prefix (consider `subagentPromptCacheTtl: 1h` for long runs; measure first, 1-hour cache writes cost more).
9. Measure with P6, then optimize from data.

---

## 11. Expected benefits vs `software@0.3.0`

- No copy-paste per stage (17×); the Human stops only at 10 gates, `BLOCKED` and blocking questions.
- Gates enforced by hooks and deny rules, not by wording.
- Session context injected automatically; starter and studio Claude configs merged.
- Testable specs (REQ/SEC IDs, EARS, tasks with dependencies) and REQ → task → test traceability.
- Independent per-task review plus a final review and CI review; capped fix loops.
- Parallel tasks in worktrees.
- Four-layer security with a report and a Human-accepted residual risk; automatic CVE and secret scanning.
- Report numbers from real tool output; `doctor` for missing tools.
- Fewer tokens per unit of work; cost visible and budgeted; responses in Vietnamese.
- Approved artifacts cannot change silently; a stage can be reopened; every stage is committed and every gate tagged.
- Unattended runs are sandboxed; notifications reach the Human away from the screen.
- With `auto` mode (Desktop, terminal or a phone-started session) the Human follows each agent, answers and approves gates from the phone via Remote Control, with native push, while approval stays Human-only.
- Orchestration reuses Claude Code's own workflow runtime instead of a custom process manager: less studio code, resumable runs, shared prompt cache.
- Demand evidence before building, and a post-launch decision from real metrics.
- Any existing project can be brought in (old studio project, studio-style docs, own docs or code only) and keeps running in the studio through change cycles with a living spec; lessons carry between projects.
- Optional 3D office view: the same information as the dashboard, at a glance and from the Human's point of view, with no runtime token cost.
- Optional Mac app around the same web UI: menu-bar badge and macOS notifications, without a second UI to maintain or an Apple Developer account.
- One state root and a project lock: phone, Desktop, terminal and headless sessions never split or overwrite state.
- Real screens without a designer: a design system and screens the Human reviews and comments on from the phone, kept in the repo as neutral files so the design tool can change; code follows tokens, and drift is caught automatically.
- Test-first from EARS, a clickable prototype to review, and real builds tested by the Human on every target platform before release.
- Research content cannot steer agents (no Bash, summaries only downstream); generated workflows are hash-checked; secrets handled by rule.

Costs: higher price per token (all Opus) and more calls, so total cost may rise even with fewer tokens per task (measure in P6); tied to Claude Code (fallback `swstudio prompt`); extra tools to install; much more code (especially P4); rename + relink + migrate for the Human. Benefits are qualitative until measured.

---

## 12. Open verification items

- Current syntax of hooks, settings, skills, agent frontmatter, `claude -p` with saved workflows; the minimum Claude Code version that has every feature used; permission mode names (`dontAsk`, `acceptEdits`).
- Official Spec Kit and Superpowers formats and licenses.
- Whether headless sessions can show in Claude Desktop; the Desktop deep link on the Human's machine.
- Installing `semgrep`, `trivy`, `osv-scanner`, `gitleaks` on the Human's machine.
- Whether short descriptions keep skill triggering accurate (evals in P1).
- Context7 MCP setup, Claude Code sandbox options, ntfy/Telegram integration, axe/Lighthouse and mobile accessibility tooling.
- Whether headless `claude -p` can create and update Design / Design System artifacts (otherwise run design stages in `auto` or `work`); how to export artboards as PNG and tokens as DTCG from those artifacts (otherwise the adapter converts); accuracy of the visual diff.
- 3D: real fps and memory on the Human's Mac with real assets; asset licences; whether the hook overhead stays in the millisecond range.
- P9: Tauri on the Human's macOS version with ad-hoc signing (notifications, launch at login, menu-bar badge).
- How to make `demand-validation` optional in a linear workflow (P2a design).
- Docs (read 2026-10-31) say prompts typed in a Remote Control client count as Human input while `-p` prompts do not; confirm the grant hook sees that difference.
- Whether a `UserPromptSubmit` hook can reliably tell a Human-typed slash command apart (P1); whether a session opened by deep link can use Remote Control right away; whether CLI terminal sessions support Remote Control (P1/P4).
- Whether hooks of one event run in parallel; whether the grant layers of §7 hold against a Bash write, inside and outside the sandbox.
- Confirmed by searching `src/` and SPEC on 2026-10-31: there is no reopen/rollback and no artifact hash at approval today.

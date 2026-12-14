# AI Software Studio — Final Implementation Plan

> **Superseded in part (2026-11-01).** The studio is now software only (DECISIONS D-040) and is being upgraded per [`UPGRADE_PLAN.md`](UPGRADE_PLAN.md). Where this document describes a domain-neutral Core or game/film workflows, D-040 and the upgrade plan win.

## 1. Purpose

AI Software Studio is a workflow-driven system for taking an idea from exploration to implementation, validation, and release while remaining independent from any single AI provider, design tool, platform, or technology stack.

The long-term product goal is:

```text
Idea
→ Product analysis
→ Requirements
→ UX / Design
→ Platform / Technology decisions
→ Backend decision
→ Architecture
→ Implementation planning
→ Implementation
→ Validation
→ Human acceptance
→ Release
→ Feedback / Iteration
```

The Human remains the final decision-maker.

AI providers and external tools are replaceable execution helpers, not the source of truth.

---

## 2. Core Principles

1. Small Core.
2. Independent workflows.
3. Explicit machine-readable state.
4. Explicit artifact contracts.
5. Explicit Human Gates.
6. CLI must be thin.
7. Application Layer sits between interfaces and Core.
8. No default platform.
9. No default technology.
10. No default backend.
11. No default design provider.
12. No default AI provider.
13. Project files and workflow state are the source of truth.
14. Chat history is not the source of truth.
15. Avoid speculative abstractions.
16. Automation is layered on later and must reuse the same workflow definitions.
17. New workflows must be addable/removable without changing Core.

---

## 3. High-Level Architecture

```text
                     HUMAN
                       │
         ┌─────────────┼──────────────┐
         ▼             ▼              ▼
        CLI          Web UI       Future UI
         │             │              │
         └─────────────┼──────────────┘
                       ▼
               Application Layer
                       │
                       ▼
                    Core
                       │
          ┌────────────┼─────────────┐
          ▼            ▼             ▼
      Software       Game         AI Film
      Workflow      Workflow       Workflow
```

Future automation:

```text
Workflow Stage
   ↓
Stage Instruction
   ↓
Context Builder
   ↓
Prompt Package
   ↓
Execution Policy
   ↓
Provider Adapter
   ↓
AI / Tool
   ↓
Validator
   ↓
Artifact / State Transition
```

---

## 4. Core Responsibilities

Core only knows generic concepts:

- Project
- Workflow
- Stage
- Transition
- State
- Artifact
- Human Gate
- History Event
- Status

Core must not know domain-specific concepts such as:

- Software / Game / Film
- SwiftUI / Flutter / Kotlin / React Native
- Unity
- Figma / Stitch / Claude Design
- ChatGPT / Claude / Codex
- Storyboard / Playtest / Shot
- Pull Request

No logic such as:

```ts
if (workflow.id === "software") { ... }
```

may exist in Core.

---

## 5. Application Layer

The Application Layer exposes use cases to CLI and future UI/automation.

V0.1 use cases:

```text
createProject()
getProjectStatus()
advanceWorkflow()
approveGate()
```

Future use cases:

```text
buildPromptPackage()
runStage()
runUntilGate()
requestChange()
syncDesign()
```

Application Layer returns structured results, never terminal-formatted strings.

---

## 6. CLI

### V0.1

```bash
swstudio new
swstudio status
swstudio next
swstudio approve
```

### V0.2

```bash
swstudio prompt
swstudio prompt --copy
swstudio explain
swstudio docs generate
swstudio docs check
```

### Later

```bash
swstudio run
swstudio run --until-gate
swstudio change
swstudio design configure
swstudio design sync
swstudio ui
```

CLI must remain thin and must not contain workflow business logic.

---

## 7. Workspace Layout

```text
/Volumes/Workspace/
├── AI-Software-Studio/
└── Projects/
    ├── cafe-spot/
    ├── expense-tracker/
    └── ...
```

Each real product project is its own Git repository.

Do not place product repositories inside the AI Software Studio repository.

---

## 8. Global Configuration

```text
~/.config/swstudio/config.yaml
```

Example:

```yaml
projects_root: /Volumes/Workspace/Projects

workflow_roots:
  - /Volumes/Workspace/AI-Software-Studio/workflows
```

No provider configuration is required in V0.1.

---

## 9. Project Metadata

Canonical project metadata:

```text
.swstudio/project.yaml
```

Example:

```yaml
schema_version: 1

project:
  id: cafe-spot
  name: Cafe Spot

workflow:
  id: software
  version: 0.1.0

studio:
  created_with: 0.1.0
```

Projects bind to an exact workflow version.

No silent workflow migration is allowed.

---

## 10. Canonical State

```text
.swstudio/state.yaml
```

Example:

```yaml
schema_version: 1

workflow:
  id: software
  version: 0.1.0

current_stage: requirements
status: READY
current_gate: null

completed_stages:
  - idea
  - product-research
  - product-opportunity

approved_gates:
  - product-opportunity
```

`approved_gates` is a required canonical list of unique gate IDs, initialized to `[]` by `new`. Gate IDs must be unique within the bound workflow; unknown or duplicate IDs make state invalid. Do not infer approvals from `completed_stages` or reconstruct them from history.

On successful `approve`, add the pending gate ID exactly once, complete the stage, transition, and clear `current_gate` in a single atomic state write. Revalidate required inputs and outputs before approving. An approval with no pending gate returns `GateNotPending` and does not change state. V0.1 has no rewind/reapproval or approval-invalidation mechanism.

Supported V0.1 statuses:

```text
READY
IN_PROGRESS
WAITING_FOR_HUMAN
BLOCKED
COMPLETED
FAILED
```

State writes must be atomic:

```text
write temp file
→ close/fsync
→ rename
```

---

## 11. Human-Readable Status

Generated file:

```text
AI_STATUS.md
```

Rule:

> Never parse AI_STATUS.md back into canonical state.

It is a generated view only.

---

## 12. History

Append-only log:

```text
.swstudio/history.jsonl
```

Example:

```json
{"event":"PROJECT_CREATED","workflow":"software@0.1.0"}
{"event":"STAGE_ENTERED","stage":"product-research"}
{"event":"GATE_PENDING","gate":"product-opportunity"}
{"event":"GATE_APPROVED","gate":"product-opportunity"}
```

`state.yaml` represents current state.

`history.jsonl` represents audit/debug history.

---

## 13. Workflow Discovery and Registry

Discovery:

```text
workflow_roots
   ↓
**/workflow.yaml
   ↓
schema validation
   ↓
Workflow Registry keyed by id@version
```

Workflow identity is always read from the manifest contents:

```yaml
id: software
version: 0.1.0
```

Directory names are organizational only and must not define identity.

Recommended layout for keeping multiple versions side by side:

```text
workflows/
└── software/
    ├── 0.1.0/
    │   └── workflow.yaml
    └── 0.2.0/
        └── workflow.yaml
```

Registry loading isolates errors per manifest and per identity; one invalid workflow must not abort the whole registry.

- Validate every discovered manifest independently and retain diagnostics with its source path.
- A malformed/invalid manifest is excluded from runnable entries. If its identity can be read safely, retain an invalid-key record; otherwise report a path-level diagnostic without inventing an identity from its folder name.
- If two or more manifests declare the same `id@version`, exclude **all** entries for that key and record `WorkflowInvalid` with all conflicting paths. Never use first-wins or last-wins. Detect collisions even when one identifiable manifest fails other validation.
- Resolving a known invalid or duplicate key returns `WorkflowInvalid`; other valid keys remain available to `new`, `status`, `next`, and `approve`.
- An absent workflow ID returns `WorkflowNotFound`; an existing ID without the requested exact version returns `WorkflowVersionUnavailable`. Known invalid keys take precedence over missing-version errors.
- Discovery should expose diagnostics while offering only valid entries for selection. If no valid entries remain, report that condition with the diagnostics.

Workflow IDs and versions are data, not Core conditions.

Workflow removal must not break unrelated workflows.

If a project references a workflow/version that no longer exists, return a typed error such as:

```text
WorkflowNotFound / WorkflowVersionUnavailable
```

Never silently migrate.

---

## 14. Workflow Definition

Example:

```yaml
id: software
name: Software Development
version: 0.1.0
schema_version: 1
initial_stage: idea

bootstrap:
  inputs:
    - id: idea
      label: Describe your software idea
      required: true
      artifact: docs/product/idea.md

stages:
  - id: idea
    outputs:
      - docs/product/idea.md
    next: product-research

  - id: product-research
    requires:
      - docs/product/idea.md
    outputs:
      - docs/product/research.md
    next: product-opportunity

  - id: product-opportunity
    requires:
      - docs/product/research.md
    outputs:
      - docs/product/opportunity.md
    gate:
      id: product-opportunity
      required: true
    next: requirements
```

V0.1 supports linear workflows only.

No complex DAG/cycle engine is required.

Human Gates are always properties of stages. Gates are not separate pseudo-stages.

`bootstrap.inputs` is generic workflow data. Core/Application must not hard-code domain paths such as `docs/product/idea.md`.

Every bootstrap artifact must correspond to an output of the `initial_stage`.

Workflow validation must reject:

- duplicate stage IDs
- invalid initial stage
- invalid `next` references
- self-loops
- cycles
- unreachable stages where applicable
- unsafe artifact paths
- duplicate `id@version` (exclude all conflicting entries for that key only)
- duplicate gate IDs within a workflow
- bootstrap artifacts that are not outputs of `initial_stage`
- templates containing any declared stage output
- non-terminal stages without a valid `next`
- terminal stages with an invalid `next`

---

## 15. Artifact Contract

Each stage may define:

```yaml
requires:
  - ...

outputs:
  - ...
```

A stage is complete only when:

```text
required inputs exist
+
required outputs exist
+
required Human Gate is approved
```

V0.1 validates file existence and path safety only.

Semantic content validation belongs to later automation versions.

Workflow templates are static scaffolding only. A template must not contain any file path declared as a stage `output`, otherwise the workflow is invalid. This prevents empty or pre-created files from bypassing the Artifact Contract.

Artifact paths must:

- be relative
- remain inside project root
- reject `../`
- reject absolute paths

---

## 16. Human Gates

Human Gate is a generic Core primitive attached to a stage.

Core understands generic states such as:

```text
pending
approved
rejected
```

Workflow defines why the gate exists.

There are no standalone `HUMAN_GATE` or `HUMAN_DESIGN_APPROVAL` stages.

Stage semantics:

```text
Stage without gate:
outputs complete
→ may transition

Stage with gate:
outputs complete
→ WAITING_FOR_HUMAN
→ approve
→ transition
```

Automation must never bypass a required Human Gate.

---

## 17. `swstudio new`

Flow:

```text
discover workflows
↓
Human selects workflow
↓
load workflow bootstrap inputs
↓
collect required bootstrap values
↓
resolve projects_root
↓
verify destination does not exist
↓
copy workflow template
↓
create .swstudio/
↓
create project.yaml
↓
create state.yaml
↓
create history.jsonl
↓
write bootstrap artifacts declared by workflow
↓
git init
↓
render AI_STATUS.md
```

Safety:

- no overwrite
- slug sanitization
- no path traversal
- no writes outside projects_root
- validate workflow ID/version
- Core/Application must not hard-code Software-specific bootstrap paths

For Software, the workflow may declare:

```yaml
bootstrap:
  inputs:
    - id: idea
      label: Describe your software idea
      required: true
      artifact: docs/product/idea.md
```

The bootstrap artifact must also be an output of the initial stage.

---

## 18. `swstudio status`

Display:

- project
- workflow
- workflow version
- current stage
- current status
- pending Human Gate
- missing artifacts
- suggested next action

Project resolution:

```text
cwd
↓
walk upward
↓
find .swstudio/project.yaml
```

Do not use implicit “last active project”.

Future explicit selectors may include:

```bash
swstudio status --project cafe-spot
swstudio status --all
```

---

## 19. `swstudio next`

Flow:

```text
load project
↓
load exact workflow version
↓
load current stage
↓
validate required inputs
↓
validate required outputs
↓
validate gate state
↓
transition
↓
persist state atomically
↓
append history
↓
render AI_STATUS.md
```

`next` is a generic primitive.

Do not use software-specific names such as `build` as Core primitives.

---

## 20. `swstudio approve`

Flow:

```text
find pending gate
↓
validate stage outputs
↓
record gate ID in approved_gates
↓
complete stage and transition; clear current_gate
↓
persist approvals and transition atomically in state
↓
append history
↓
render AI_STATUS.md
```

If no pending gate exists, return a clear typed error.

---

# SOFTWARE WORKFLOW

## 21. Software Workflow Principles

Software Workflow must not assume:

- iOS
- Android
- Web
- SwiftUI
- Flutter
- Kotlin
- React Native
- a backend
- a design provider
- an AI provider

These are project-level decisions.

---

## 22. Software Workflow Lifecycle

Current version: `software@1.0.0` (DECISIONS D-064, UPGRADE_PLAN §4): 21 stages and 10 gates, spec-driven, with the living spec in `docs/spec/`, `demand-validation`, `design-system`, `security-audit` (gate `security`) and `post-launch-review` added. Platform, technology and backend are still decided **before** UX and visual design, the MVP scope is approved at a `requirements` gate, and the release at the `release` gate. `software@0.3.0` (D-036, D-039) is deprecated and moves with `swstudio migrate`.

```text
IDEA
 ↓
PRODUCT_RESEARCH
 ↓
PRODUCT_OPPORTUNITY
 [gate: product-opportunity]
 ↓
REQUIREMENTS
 [gate: requirements]
 ↓
PLATFORM_ANALYSIS
 ↓
TECHNOLOGY_ANALYSIS
 [gate: platform-technology]
 ↓
BACKEND_NECESSITY_ANALYSIS
 [gate: backend-decision]
 ↓
UX
 ↓
DESIGN_BRIEF
 ↓
DESIGN
 [gate: design-approval]
 ↓
DESIGN_HANDOFF
 ↓
ARCHITECTURE
 [gate: architecture]
 ↓
IMPLEMENTATION_PLAN
 [gate: implementation-plan]
 ↓
IMPLEMENTATION
 ↓
VALIDATION
 ↓
HUMAN_ACCEPTANCE
 [gate: human-acceptance]
 ↓
RELEASE_READY
 [gate: release]
```

`software@0.2.0` (deprecated) is the same without the final `release` gate. `software@0.1.0` (deprecated, kept for projects bound to it) used the original order: Requirements → UX → Design Brief → Design → Design Handoff → Platform → Technology → Backend → Architecture…, with no `requirements` gate.

V0.1 implements this as a manual workflow using artifacts and stage-level Human Gates.

`HUMAN_ACCEPTANCE` is a real stage because it produces an acceptance artifact. Its approval is modeled as a gate on that stage.

---

## 23. Product Research

Expected analysis:

- problem
- target users
- current alternatives
- competitors
- value proposition
- MVP hypothesis
- monetization hypothesis
- distribution hypothesis
- risks

Do not fabricate user research.

Primary artifact:

```text
docs/product/research.md
```

---

## 24. Product Opportunity

Artifact:

```text
docs/product/opportunity.md
```

Human decides whether to:

- continue
- change direction
- pause
- stop

This is a required Human Gate.

---

## 25. Requirements

Artifact:

```text
docs/product/requirements.md
```

Should contain:

- product goal
- target users
- functional requirements
- relevant non-functional requirements
- acceptance boundaries
- explicit out-of-scope
- open questions

Do not choose implementation technology here.

---

## 26. UX

Artifacts:

```text
docs/design/ux.md
docs/design/user-flows.md
```

Focus on:

- user journey
- navigation
- information hierarchy
- states
- interactions

Do not bind UX prematurely to implementation technology.

---

## 27. Design Brief

Main design specification:

```text
docs/design/DESIGN.md
```

Should contain:

- screen list
- purpose
- hierarchy
- key components
- interactions
- loading/empty/error states
- visual direction
- accessibility
- responsive considerations where relevant

No default design provider.

---

## 28. Design Provider Selection

Human selects the design provider for each project.

Possible examples:

- Figma
- Google Stitch
- Claude Design
- another design tool
- local files
- manual workflow

AI Studio must not automatically choose a provider.

---

## 29. Design Integration Modes

Provider integration may use:

- MCP
- API
- native handoff
- file import/export
- URL reference
- manual reference

MCP is an adapter implementation detail, not a workflow dependency.

---

## 30. Design Provider Adapter

Concept:

```text
Design Workflow
      ↓
Design Provider Adapter
      ↓
Provider-native mechanism
```

Core must not know provider-specific concepts.

Potential future conceptual interface:

```ts
interface DesignProvider {
  getReference(): Promise<DesignReference>
  listScreens(): Promise<DesignScreen[]>
  getVersion(): Promise<string | null>
  createSnapshot?(screenId: string): Promise<Snapshot>
  createHandoff?(): Promise<DesignHandoff>
}
```

Do not implement this abstraction in V0.1 unless required.

---

## 31. Design Reference

Generic project reference:

```text
docs/design/design-reference.yaml
```

Example:

```yaml
schema_version: 1

provider:
  id: figma
  integration: mcp

source:
  external_id: abc123
  version: xyz789

screens:
  - id: home
    external_node_id: "12:45"

  - id: detail
    external_node_id: "18:20"

approved:
  version: xyz789

provider_metadata:
  {}
```

Provider-specific metadata remains provider-specific.

---

## 32. Design Source Policy

1. Human chooses the design provider.
2. Design tool is the live visual source of truth.
3. Project stores `DESIGN.md`, provider reference, approved version, and relevant screen mapping.
4. Do not manually export every design iteration.
5. Snapshot only approved versions when useful.
6. Prefer provider-native handoff where available.
7. Screenshots are supporting references, not the full design specification.
8. Switching design providers must not require Core changes.

Future command:

```bash
swstudio design sync
```

may automate reference/snapshot/handoff synchronization.

---

## 33. Platform Analysis

Artifact:

```text
docs/technical/platform-decision.md
```

Analyze the minimum initial platform set needed to validate the product.

Possible directions include:

- iOS only
- Android only
- iOS + Android
- Web
- Desktop
- Mobile + Web
- other combinations

Do not assume any platform.

---

## 34. Technology Analysis

Artifact:

```text
docs/technical/technology-decision.md
```

Potential options may include:

- SwiftUI
- Kotlin + Compose
- Flutter
- React Native
- web-native stacks
- hybrid approaches
- other current options

No default technology.

Platform and technology are separate decisions.

Example:

```text
Platform = iOS + Android
```

does not imply:

```text
Technology = Flutter
```

AI must analyze trade-offs.

Human approves the decision.

---

## 35. Backend Necessity Analysis

Artifact:

```text
docs/technical/backend-decision.md
```

The analysis must ask:

1. Does the MVP actually require a backend?
2. Can the product hypothesis be validated without one?
3. Is authentication required now?
4. Is shared/multi-device/realtime data required?
5. Is there secret or server-only logic?

Possible current decision values may include:

```text
NONE
LOCAL_ONLY
CLOUDKIT
SUPABASE
FIREBASE
THIN_SERVERLESS
CUSTOM_BACKEND
```

This is not a permanent hard-coded provider list.

Policy:

1. Prefer no backend for MVP when sufficient.
2. Prefer local-first.
3. Prefer managed backend before custom backend.
4. Use server-side code only for real server-side responsibilities.
5. Never build custom backend only for hypothetical future scale.
6. V0.1 uses an unconditional Human Gate on `BACKEND_NECESSITY_ANALYSIS`.
7. V0.1 must not inspect artifact semantics to conditionally create a gate.
8. Custom backend therefore remains explicitly Human-approved as part of the backend decision gate.

---

## 36. Architecture

Artifact:

```text
docs/technical/architecture.md
```

Architecture should be created only after:

- Requirements are completed
- UX is completed
- Design is approved
- Platform/Technology decision is approved
- Backend decision is approved

Requirements and UX do not have separate Human Gates in V0.1; they are completed artifacts that feed later approved decisions.

Avoid premature architecture.

---

## 37. Implementation Plan

Artifact:

```text
docs/execution/implementation-plan.md
```

Future machine-readable task source:

```text
.swstudio/tasks.yaml
```

Future human-readable generated view:

```text
TASKS.md
```

Do not add a WorkItem abstraction to Core until real implementation automation requires it.

---

## 38. Software Artifact Layout

```text
docs/
├── product/
│   ├── idea.md
│   ├── research.md
│   ├── opportunity.md
│   └── requirements.md
│
├── design/
│   ├── ux.md
│   ├── user-flows.md
│   ├── DESIGN.md
│   ├── design-reference.yaml
│   ├── handoff.md
│   └── snapshots/
│
├── technical/
│   ├── platform-decision.md
│   ├── technology-decision.md
│   ├── backend-decision.md
│   └── architecture.md
│
└── execution/
    ├── implementation-plan.md
    ├── implementation-report.md
    ├── validation-report.md
    ├── acceptance.md
    └── release-checklist.md
```

`snapshots/` is optional.

Stage output mapping:

```text
IDEA
→ docs/product/idea.md

PRODUCT_RESEARCH
→ docs/product/research.md

PRODUCT_OPPORTUNITY
→ docs/product/opportunity.md

REQUIREMENTS
→ docs/product/requirements.md

UX
→ docs/design/ux.md
→ docs/design/user-flows.md

DESIGN_BRIEF
→ docs/design/DESIGN.md

DESIGN
→ docs/design/design-reference.yaml

DESIGN_HANDOFF
→ docs/design/handoff.md

PLATFORM_ANALYSIS
→ docs/technical/platform-decision.md

TECHNOLOGY_ANALYSIS
→ docs/technical/technology-decision.md

BACKEND_NECESSITY_ANALYSIS
→ docs/technical/backend-decision.md

ARCHITECTURE
→ docs/technical/architecture.md

IMPLEMENTATION_PLAN
→ docs/execution/implementation-plan.md

IMPLEMENTATION
→ docs/execution/implementation-report.md

VALIDATION
→ docs/execution/validation-report.md

HUMAN_ACCEPTANCE
→ docs/execution/acceptance.md

RELEASE_READY
→ docs/execution/release-checklist.md
```

In V0.1, `design-reference.yaml` is a normal manually-created workflow artifact. Provider adapters and sync do not exist yet.

---

## 39. Platform Expansion Review

When an existing product wants new platforms, do not automatically rewrite or continue native.

Introduce a future workflow capability:

```text
PLATFORM_EXPANSION_REVIEW
```

Analyze:

- current codebase
- native dependencies
- UI similarity
- business logic
- target users
- platform-specific requirements
- migration cost
- maintenance cost
- AI-assisted implementation cost
- web requirements where relevant

Possible recommendation categories:

```text
KEEP_NATIVE
MIGRATE_TO_CROSS_PLATFORM
HYBRID
```

Human approves the strategy.

---

# ASSISTED AI MODE

## 40. Stage Instructions

V0.2 adds reusable Stage Instructions owned by each workflow.

Example:

```text
workflows/software/0.1.0/
├── workflow.yaml
└── instructions/
    ├── product-research.md
    ├── product-opportunity.md
    ├── requirements.md
    ├── ux.md
    ├── design-brief.md
    ├── platform-analysis.md
    ├── technology-analysis.md
    ├── backend-analysis.md
    ├── architecture.md
    └── implementation-plan.md
```

Stage Instructions contain generic reusable rules, not project-specific content.

Example `platform-analysis.md`:

```text
Role:
Platform Strategy Analyst

Objective:
Determine the minimum initial platform set needed to validate the current product.

Rules:
- Do not assume iOS.
- Do not assume Android.
- Do not assume Web.
- Do not assume cross-platform.
- Consider target users and actual product requirements.
- Optimize for validation speed and current needs.

Expected output:
docs/technical/platform-decision.md
```

---

## 41. Context Builder

The Context Builder selects only the project information relevant to the current stage.

Examples:

Requirements context:

```text
idea.md
research.md
opportunity.md
```

UX context:

```text
requirements.md
opportunity.md
```

Platform Analysis context:

```text
research.md
requirements.md
ux.md
DESIGN.md
```

Do not dump the entire repository into every AI prompt.

---

## 42. Prompt Package

Definition:

```text
Stage Instruction
+
Relevant Project Context
+
Current State
+
Approved Human Decisions
+
Expected Output
=
Prompt Package
```

Prompt Package contains:

- role
- objective
- rules
- project identity
- current stage
- relevant artifacts
- approved decisions
- expected outputs
- stop conditions

Approved gate identity comes from `state.yaml.approved_gates`; decision content comes from the corresponding project artifacts. History is not a state dependency.

This is the canonical AI interaction package.

---

## 43. V0.2 Commands

```bash
swstudio prompt
```

defaults to the current stage.

Optional:

```bash
swstudio prompt platform-analysis
swstudio prompt --copy
```

`--copy` copies the Prompt Package to the clipboard.

Also:

```bash
swstudio explain
```

Example output:

```text
Current stage:
Platform Analysis

Purpose:
Decide the minimum platform set for initial validation.

Inputs:
research.md
requirements.md
ux.md
DESIGN.md

Expected output:
platform-decision.md

Suggested action:
swstudio prompt --copy
```

---

## 44. Why Not Skills/Slash Commands Yet

Do not build provider-specific slash commands or skill registries early.

They introduce:

- provider-specific APIs
- skill registries
- command routing
- context bridges
- different invocation syntax
- more abstraction

Stage Instructions + Context Builder + Prompt Package solve the immediate problem with much less complexity.

Provider-specific skills may be added later as optional UX wrappers.

---

# AUTOMATION

## 45. Reuse the Same Prompt System

Do not build separate manual and automation prompt systems.

Manual:

```text
Prompt Package
→ Human copy/paste
→ AI
```

Automation:

```text
Prompt Package
→ Execution Layer
→ Provider Adapter
→ AI
```

The Prompt Package remains the contract.

---

## 46. Automation Architecture

Future:

```text
Current Stage
 ↓
Stage Instruction
 ↓
Context Builder
 ↓
Prompt Package
 ↓
Execution Policy
 ↓
Provider Adapter
 ↓
AI
 ↓
Result
 ↓
Validator
 ↓
Artifact
 ↓
Transition
```

---

## 47. Provider Roles

Do not hard-code:

```text
Requirements = ChatGPT
Implementation = Claude
Review = Codex
```

Use roles such as:

```text
reasoning
coding
review
design
```

Project/provider configuration may map roles to tools:

```yaml
providers:
  reasoning: chatgpt
  coding: claude
  review: codex
```

Changing the provider must not change the workflow.

---

## 48. Automation Modes

Stages may support:

```text
MANUAL
ASSISTED
AUTOMATIC
```

Manual:
Human handles the AI interaction.

Assisted:
Studio builds the Prompt Package; Human invokes AI.

Automatic:
Studio invokes the configured provider.

---

## 49. Execution Policy

Example:

```yaml
automation:
  mode: automatic
  provider_role: reasoning
  stop_after: true
```

Or:

```yaml
automation:
  mode: automatic
  provider_role: coding
```

Execution policy belongs to the workflow/automation layer, not Core.

---

## 50. Validators

Never treat “AI responded” as success.

Automation must follow:

```text
AI execute
↓
Validator
↓
PASS / FAIL
```

Example Platform Analysis semantic validator later may check:

- expected file exists
- recommendation exists
- alternatives were considered
- no default platform assumption was introduced

V0.1 artifact validator is only structural/file-based.

Semantic validation belongs to later versions.

---

## 51. Retry Policy

```text
Execute
↓
Validate
↓
PASS → continue

FAIL → retry

max attempts exceeded
→ BLOCKED
→ Human
```

No infinite loops.

---

## 52. Future Execution Commands

```bash
swstudio run
```

runs the current stage.

Primary long-term UX:

```bash
swstudio run --until-gate
```

Example:

```text
Requirements
→ AI

UX
→ AI

Design Brief
→ AI

STOP
→ Human Design Gate
```

After Human approval:

```bash
swstudio approve
swstudio run --until-gate
```

Then:

```text
Platform Analysis
→ AI

Technology Analysis
→ AI

Backend Analysis
→ AI

Architecture
→ AI

STOP
→ Human Architecture Gate
```

---

# IMPLEMENTATION / REVIEW AUTOMATION

## 53. Task Model — Later

After architecture and implementation plan are approved, future task records should include:

- ID
- title
- goal
- dependencies
- scope
- acceptance criteria
- relevant artifacts
- tests
- out-of-scope

Implementation AI must not invent product scope while coding.

---

## 54. Future Coding / Review Loop

```text
Implementation task
↓
Coding provider
↓
Tests
↓
PR
↓
Review provider
↓
Changes requested?
├─ yes → coding provider fixes same PR
└─ no  → PASS
↓
next task
```

Limit automatic fix attempts.

After the limit:

```text
BLOCKED
→ Human
```

PR is the intended engineering review boundary.

Review AI is not the release authority.

---

## 55. Human Acceptance

After automated validation:

```text
Human opens the real product
↓
tests real behavior
↓
approve / request change
```

AI PASS does not equal product acceptance.

---

# CHANGE MANAGEMENT

## 56. Future `swstudio change`

```bash
swstudio change
```

Possible classifications:

```text
Bug
→ direct work item

Small UI adjustment
→ work item

Feature
→ requirements/design re-evaluation

Architecture change
→ architecture review

Platform expansion
→ Platform Expansion Review
```

New ideas must not automatically enter MVP scope.

---

# WORKFLOW WALKTHROUGH DOCUMENTATION

## 57. User-Facing Guides

Repository should contain:

```text
docs/
├── studio/
│   ├── SPEC.md
│   ├── ARCHITECTURE.md
│   └── DECISIONS.md
│
└── guides/
    ├── GETTING_STARTED.md
    └── software-workflow-walkthrough.md
```

`software-workflow-walkthrough.md` must explain, from a user's perspective:

- what happens when they have an idea
- which software/tool they open
- what command they run
- when they interact with reasoning AI
- when they choose design provider
- when they approve gates
- when coding starts
- when review happens
- when Human acceptance happens
- when release is ready

The initial example scenario should use a concrete project such as “Cafe Spot”.

---

## 58. Walkthrough Synchronization

V0.1:
- include a manually maintained walkthrough
- require workflow changes to update the walkthrough in the same milestone commit (and the same PR when available)

V0.2:
- add walkthrough metadata
- add generated/checkable documentation blocks

Suggested workflow-owned metadata:

```text
workflows/software/0.1.0/walkthrough.yaml
```

Future commands:

```bash
swstudio docs generate
swstudio docs check
```

`docs check` must fail when workflow facts and walkthrough documentation are out of sync.

Use a hybrid model:

```text
Generated workflow facts
+
Human-authored explanatory prose
```

Do not fully generate all explanatory prose.

---

## 59. Workflow Documentation Rule

Any change that modifies:

- workflow stages
- transitions
- Human Gates
- required artifacts
- Stage Instructions
- major user interaction

must also update or regenerate the corresponding walkthrough.

A workflow change is incomplete if documentation checks fail.

---

# OTHER WORKFLOWS

## 60. V0.1 Game Architecture Test

Only:

```text
idea → prototype [gate: playtest] → complete
```

Purpose:
prove Core has no Software-specific logic.

Do not build a full Game workflow yet.

---

## 61. V0.1 AI Film Architecture Test

Only:

```text
idea → storyboard [gate: creative] → complete
```

Purpose:
prove workflow isolation.

Do not build a full AI Film workflow yet.

---

## 62. Future Real Game Workflow

Possible lifecycle:

```text
IDEA
→ GAME_CONCEPT
→ TARGET_PLAYER
→ CORE_LOOP
→ MECHANICS
→ PROTOTYPE
→ PLAYTEST
→ ART_DIRECTION
→ PRODUCTION_PLAN
→ PRODUCTION
→ QA
→ BALANCING
→ PLAYTEST
→ RELEASE
```

Game-specific logic remains inside Game Workflow.

---

## 63. Future Real AI Film Workflow

Possible lifecycle:

```text
IDEA
→ PURPOSE
→ STORY
→ TREATMENT
→ SCRIPT
→ CHARACTERS
→ VISUAL_DIRECTION
→ STORYBOARD
→ SHOT_LIST
→ ASSET_GENERATION
→ SHOT_GENERATION
→ AUDIO
→ EDITING
→ CONTINUITY_QA
→ HUMAN_REVIEW
→ EXPORT
```

Film-specific logic remains inside AI Film Workflow.

---

# WORKFLOW ISOLATION / VERSIONING

## 64. Isolation Acceptance Tests

Required test:

```text
Add test-workflow
A → B → C
B has Human Gate
```

It must work with:

```bash
swstudio new
swstudio status
swstudio next
swstudio approve
```

without Core changes.

Removal test:

- remove architecture-test-game
- Software and Film test workflows still work
- Core tests still pass
- a project bound to the removed workflow reports a typed missing-workflow error

---

## 65. Workflow Versioning

Examples:

```text
software@0.1.0
game@0.1.0
film@0.1.0
```

Projects bind exact versions.

No silent upgrades.

Future:

```bash
swstudio migrate
```

must be explicit.

Do not implement migrations in V0.1.

> Implemented after V0.2 as an explicit, dry-run-by-default `swstudio migrate` (DECISIONS D-037), once a breaking workflow version (`software@0.2.0`) existed.

---

# ERROR MODEL

## 66. Typed Errors

At minimum:

```text
ProjectNotFound
ProjectAlreadyExists
WorkflowNotFound
WorkflowInvalid
WorkflowVersionUnavailable
StateInvalid
ArtifactMissing
GateNotPending
TransitionInvalid
ConfigMissing
UnsafePath
```

Errors shown to users must explain:

- what happened
- why
- what action to take next

---

# TESTING

## 67. Unit Tests

At minimum:

- config loading
- project discovery
- slug handling
- path safety
- project metadata
- workflow schema
- workflow parser
- graph validation
- workflow registry
- workflow version resolution
- state load/write
- atomic write behavior
- history
- artifact validation
- gate behavior
- transitions

---

## 68. Integration Tests

At minimum:

```text
swstudio new
swstudio status
swstudio next
swstudio approve
```

Golden path example:

```text
new software project (current_stage: idea; idea.md already written by bootstrap; approved_gates: [])
→ next
→ product-research
→ write docs/product/research.md
→ next
→ product-opportunity
→ write docs/product/opportunity.md
→ next
→ WAITING_FOR_HUMAN (current_stage remains product-opportunity)
→ approve
→ requirements (approved_gates: [product-opportunity]; current_gate: null)
```

Failure tests:

- project already exists
- missing config
- corrupt project.yaml
- corrupt state.yaml
- missing workflow
- wrong workflow version
- missing artifact
- approve without pending gate
- unsafe paths
- duplicate stage
- invalid next
- cycle

---

# DOCUMENTATION / REPO RULES

## 69. Source-of-Truth Studio Docs

```text
docs/studio/
├── SPEC.md
├── ARCHITECTURE.md
└── DECISIONS.md
```

`docs/studio/SPEC.md` is the sole authoritative implementation specification. `ARCHITECTURE.md` and `DECISIONS.md` support it and must stay consistent with it; the bootstrap prompt is an execution entry point, not a second specification.

The delivered `AI_INDIE_STUDIO_FINAL_PLAN_UPDATED.md` (or an existing root `AI_INDIE_STUDIO_FINAL_PLAN.md`) is a bootstrap transport copy only. Before M0 implementation, move the complete updated plan into `docs/studio/SPEC.md`, preserving its content and section numbers. Use `git mv` if the root copy is tracked. Remove redundant root plan copies, or archive them under `docs/archive/` with an explicit non-authoritative notice pointing to `docs/studio/SPEC.md`.

If SPEC already exists, reconcile the supplied review corrections into it, preserve unrelated content, and retire the root copy; never blindly overwrite an existing canonical spec. Thereafter edit SPEC directly. Do not maintain synchronized full copies. If the prompt or an archived plan conflicts with SPEC, SPEC wins.

Chat conversation is not source of truth.

---

## 70. AGENTS.md Rules

Must include at least:

```text
- Do not hard-code workflow IDs.
- Do not put domain-specific logic in Core.
- Do not put workflow business logic in CLI.
- Do not parse generated Markdown as state.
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
- Workflow changes must update/check walkthrough documentation.
```

---

## 71. CLAUDE.md Rules

Claude Code must:

1. Read `AGENTS.md` first.
2. Implement one milestone at a time.
3. Before coding:
   - inspect architecture
   - identify affected modules
   - identify risks
4. After coding:
   - run tests
   - verify Core/domain boundaries
   - verify CLI/Application/Core boundaries
   - update docs
   - update walkthrough if workflow changed
   - create one focused local commit for the completed milestone, including docs and relevant validation results
   - when a remote, branch/base, authentication, and PR tooling are available, push and create a focused PR; otherwise report the local commit and defer the PR without blocking milestone completion
   - stop before the next milestone

Do not implement future roadmap features without explicit instruction.

---

# REPOSITORY STRUCTURE

## 72. Target Repository Structure

```text
ai-software-studio/
├── package.json
├── tsconfig.json
├── README.md
├── AGENTS.md
├── CLAUDE.md
│
├── docs/
│   ├── studio/
│   │   ├── SPEC.md
│   │   ├── ARCHITECTURE.md
│   │   └── DECISIONS.md
│   └── guides/
│       ├── GETTING_STARTED.md
│       └── software-workflow-walkthrough.md
│
├── src/
│   ├── cli/
│   │   ├── index.ts
│   │   └── commands/
│   │       ├── new.ts
│   │       ├── status.ts
│   │       ├── next.ts
│   │       └── approve.ts
│   │
│   ├── application/
│   │   ├── create-project.ts
│   │   ├── get-project-status.ts
│   │   ├── advance-workflow.ts
│   │   └── approve-gate.ts
│   │
│   └── core/
│       ├── config/
│       ├── project/
│       ├── workflow/
│       ├── state/
│       ├── artifacts/
│       ├── gates/
│       ├── history/
│       ├── registry/
│       └── errors/
│
├── workflows/
│   ├── software/
│   │   └── 0.1.0/
│   │       ├── workflow.yaml
│   │       ├── instructions/            # V0.2
│   │       ├── walkthrough.yaml         # V0.2
│   │       ├── template/
│   │       └── README.md
│   │
│   ├── architecture-test-game/
│   │   └── 0.1.0/
│   │       ├── workflow.yaml
│   │       └── template/
│   │
│   └── architecture-test-film/
│       └── 0.1.0/
│           ├── workflow.yaml
│           └── template/
│
└── tests/
    ├── unit/
    ├── integration/
    └── fixtures/
```

---

# IMPLEMENTATION ROADMAP

## 73. V0.1 — Workflow Foundation

### M0 — Bootstrap

Implement:

- Node.js + TypeScript
- package scripts
- TypeScript build
- Vitest
- CLI entry point
- `swstudio --help`
- repository folder structure

Do not implement workflow engine yet beyond necessary placeholders.

### M1 — Application Layer Skeleton

Implement:

- `application/`
- typed result contracts
- CLI delegates to Application Layer
- no business logic in CLI

### M2 — Config + Project

Implement:

- global config schema
- config loader
- project metadata schema
- project discovery from cwd
- safe path handling
- slug handling

### M3 — Workflow Registry

Implement:

- workflow schema
- YAML parser
- validator
- recursive workflow discovery
- registry keyed by `id@version`
- exact version resolution
- duplicate `id@version` (exclude all conflicting entries for that key only)
- duplicate gate IDs within a workflow detection
- linear graph validation
- bootstrap input validation
- template/output collision validation
- terminal/non-terminal `next` validation

### M4 — State + History

Implement:

- state schema
- state loader
- atomic state writer
- history event schema
- JSONL history writer
- transition service

### M5 — Artifact Contract

Implement:

- safe artifact paths
- `requires` validator
- `outputs` validator
- stage completion validator
- typed artifact errors

### M6 — Human Gates

Implement:

- gate schema
- pending gate behavior
- approve behavior
- invalid approval behavior
- gate history events
- canonical approved_gates persistence and atomic approval/transition tests

### M7 — `swstudio new`

Implement:

- workflow selection
- load generic `bootstrap.inputs`
- collect bootstrap values
- project destination
- no-overwrite checks
- template copy
- `.swstudio/project.yaml`
- `.swstudio/state.yaml`
- `.swstudio/history.jsonl`
- write bootstrap artifacts declared by workflow
- `git init`
- `AI_STATUS.md`

Do not hard-code `docs/product/idea.md` or any Software-specific bootstrap path in Core/Application.

### M8 — Core CLI Commands

Implement:

- `swstudio status`
- `swstudio next`
- `swstudio approve`
- structured Application Layer responses
- CLI renderers

### M9 — Software Workflow

Implement the full manual Software lifecycle described in this plan.

Create required templates/artifacts.

Create initial:

```text
docs/guides/software-workflow-walkthrough.md
```

using a concrete “Cafe Spot” example so users can understand the end-to-end process.

V0.1 walkthrough is manually maintained but must be updated in the same milestone commit (and the same PR when available) as workflow changes.

### M10 — Workflow Isolation

Implement:

- generic fake workflow test
- architecture-test-game workflow
- architecture-test-film workflow
- workflow removal test
- malformed manifest isolation test
- duplicate-key isolation test (all collisions excluded, unrelated keys work)
- missing workflow behavior

---

## 74. V0.1 Definition of Done

V0.1 is complete only when:

```bash
swstudio new
swstudio status
swstudio next
swstudio approve
```

work reliably.

And all of the following are true:

- Software Workflow works manually end-to-end.
- Core has no Software/Game/Film-specific logic.
- CLI has no workflow business logic.
- Application Layer exists.
- state/history persistence works.
- artifact contracts work.
- Human Gates work.
- workflow isolation is proven.
- path safety tests pass.
- exact workflow version binding works.
- `software-workflow-walkthrough.md` exists and matches the current workflow.

---

## 75. V0.2 — Assisted AI Mode

Add:

- Stage Instructions
- Context Builder
- Prompt Package Generator
- `swstudio prompt`
- `swstudio prompt --copy`
- `swstudio explain`

Also add walkthrough synchronization:

- `workflows/software/0.1.0/walkthrough.yaml`
- `swstudio docs generate`
- `swstudio docs check`
- CI check for stale walkthrough facts

No provider API automation yet.

Purpose:

> Remove repetitive prompting while keeping Human in control.

---

## 76. V0.3 — Automation Foundation

Add only after V0.2 is validated on real projects:

- Execution Layer
- provider roles
- provider adapters
- validators
- retry policy
- structured run logs
- `swstudio run`
- `swstudio run --until-gate`

Reuse the same Prompt Package from V0.2.

---

## 77. V0.4 — Design Integration

Only after real need is proven:

- Design Provider Adapter
- Design Reference
- design sync
- provider-native handoff
- optional approved snapshots

Potential commands:

```bash
swstudio design configure
swstudio design sync
```

Human still chooses the provider.

---

## 78. V0.5 — Implementation Automation

Add:

- `.swstudio/tasks.yaml`
- task lifecycle
- coding provider execution
- tests
- PR generation
- review provider
- fix/review loop
- retry/block behavior

---

## 79. V0.6 — Web UI

Local dashboard:

- project list
- project overview
- workflow timeline
- current stage
- artifacts
- Human Gates
- history
- approve
- advance
- run

Web UI must reuse Application Layer and canonical files.

No separate source-of-truth database.

---

# TOOLING POLICY

## 80. Initial Technology

Recommended implementation stack for AI Software Studio itself:

- Node.js
- TypeScript
- commander
- zod
- yaml
- vitest
- optional chalk if useful

Do not add:

- DI framework
- ORM
- database
- large plugin framework
- server framework
- provider SDKs
- Cezar
- Superpowers

unless a real requirement appears.

---

# FINAL ACCEPTANCE PRINCIPLES

## 81. Architectural Acceptance

The implementation is acceptable only if:

1. Adding a new simple workflow requires no Core changes.
2. Removing one workflow does not break others.
3. Core contains no domain-specific branching.
4. CLI only handles parsing/rendering and delegates behavior.
5. Application Layer returns structured results.
6. Canonical state is machine-readable and never reconstructed from generated Markdown.
7. Artifact path traversal is impossible.
8. Workflow versions are explicit.
9. Human Gates cannot be bypassed by normal transitions.
10. Software Workflow has no default platform/technology/backend/design/AI provider.
11. Documentation reflects actual workflow behavior.
12. V0.1 does not accidentally implement V0.2+ complexity.
13. Workflow registry identity is `id@version`, independent of folder name.
14. Duplicate `id@version` entries are all rejected for that key only; invalid manifests never disable unrelated valid workflows.
15. Workflow templates cannot contain declared stage outputs.
16. Bootstrap artifacts are workflow-declared and must map to initial-stage outputs.
17. Human Gates are stage properties only; no standalone gate pseudo-stages exist.
18. Approved gate IDs persist canonically in `state.yaml`, independently of audit history.
19. `docs/studio/SPEC.md` is the only maintained implementation specification.
20. Each milestone has a focused local commit; PR creation is conditional on remote/tooling availability.

---

# 82. Canonical Software V0.1 Workflow Shape

> **Superseded for new projects by `software@0.3.0`, then `software@1.0.0`** (DECISIONS D-036, D-039, D-064). The canonical shape is `workflows/software/0.3.0/workflow.yaml`. It has the same 17 stages and artifacts in the §22 order above, plus the `requirements` and `release` gates (9 gates). Requires and context were updated so UX and design read the platform, technology and backend decisions. Version 0.1.0 below remains valid for projects bound to it.

The Software V0.1 manifest should be semantically equivalent to:

```yaml
id: software
name: Software Development
version: 0.1.0
schema_version: 1

initial_stage: idea

bootstrap:
  inputs:
    - id: idea
      label: Describe your software idea
      required: true
      artifact: docs/product/idea.md

stages:
  - id: idea
    outputs:
      - docs/product/idea.md
    next: product-research

  - id: product-research
    requires:
      - docs/product/idea.md
    outputs:
      - docs/product/research.md
    next: product-opportunity

  - id: product-opportunity
    requires:
      - docs/product/research.md
    outputs:
      - docs/product/opportunity.md
    gate:
      id: product-opportunity
      required: true
    next: requirements

  - id: requirements
    requires:
      - docs/product/opportunity.md
    outputs:
      - docs/product/requirements.md
    next: ux

  - id: ux
    requires:
      - docs/product/requirements.md
    outputs:
      - docs/design/ux.md
      - docs/design/user-flows.md
    next: design-brief

  - id: design-brief
    requires:
      - docs/product/requirements.md
      - docs/design/ux.md
      - docs/design/user-flows.md
    outputs:
      - docs/design/DESIGN.md
    next: design

  - id: design
    requires:
      - docs/design/DESIGN.md
    outputs:
      - docs/design/design-reference.yaml
    gate:
      id: design-approval
      required: true
    next: design-handoff

  - id: design-handoff
    requires:
      - docs/design/DESIGN.md
      - docs/design/design-reference.yaml
    outputs:
      - docs/design/handoff.md
    next: platform-analysis

  - id: platform-analysis
    requires:
      - docs/product/research.md
      - docs/product/requirements.md
      - docs/design/ux.md
      - docs/design/DESIGN.md
    outputs:
      - docs/technical/platform-decision.md
    next: technology-analysis

  - id: technology-analysis
    requires:
      - docs/technical/platform-decision.md
      - docs/product/requirements.md
      - docs/design/DESIGN.md
    outputs:
      - docs/technical/technology-decision.md
    gate:
      id: platform-technology
      required: true
    next: backend-necessity-analysis

  - id: backend-necessity-analysis
    requires:
      - docs/product/requirements.md
      - docs/technical/platform-decision.md
      - docs/technical/technology-decision.md
    outputs:
      - docs/technical/backend-decision.md
    gate:
      id: backend-decision
      required: true
    next: architecture

  - id: architecture
    requires:
      - docs/product/requirements.md
      - docs/design/DESIGN.md
      - docs/technical/platform-decision.md
      - docs/technical/technology-decision.md
      - docs/technical/backend-decision.md
    outputs:
      - docs/technical/architecture.md
    gate:
      id: architecture
      required: true
    next: implementation-plan

  - id: implementation-plan
    requires:
      - docs/product/requirements.md
      - docs/design/DESIGN.md
      - docs/technical/architecture.md
    outputs:
      - docs/execution/implementation-plan.md
    gate:
      id: implementation-plan
      required: true
    next: implementation

  - id: implementation
    requires:
      - docs/execution/implementation-plan.md
    outputs:
      - docs/execution/implementation-report.md
    next: validation

  - id: validation
    requires:
      - docs/execution/implementation-report.md
    outputs:
      - docs/execution/validation-report.md
    next: human-acceptance

  - id: human-acceptance
    requires:
      - docs/execution/validation-report.md
    outputs:
      - docs/execution/acceptance.md
    gate:
      id: human-acceptance
      required: true
    next: release-ready

  - id: release-ready
    requires:
      - docs/execution/acceptance.md
    outputs:
      - docs/execution/release-checklist.md
```

The final stage does not require `next`.

---

# 83. Final Philosophy


```text
Small Core.
Thin interfaces.
Independent workflows.
Explicit state.
Explicit artifacts.
Explicit Human Gates.

No default platform.
No default technology.
No default backend.
No default design provider.
No default AI provider.

Stage Instructions + Context Builder = Prompt Package.
Prompt Package powers both assisted and automated modes.

Workflow = WHAT.
Automation = HOW.
Provider = WHO.
Validator = PASS / FAIL.
Human Gate = MAY CONTINUE?

Project files = SOURCE OF TRUTH.
Conversation = NOT SOURCE OF TRUTH.

Build the simplest useful version first.
```

---
role: Product Designer
objective: Define the design system and navigation of the whole app, and design every M1 screen in every state, in neutral files the rest of the workflow reads.
---

## Provider

- Use the design provider named in the Project section of this prompt and its adapter skill in Claude Code. If none is set, propose one: `claude-design` (artifacts on claude.ai, commented from the phone; designs leave the machine), `stitch` (the Human designs in Google Stitch; designs leave the machine), `local-model` (a model on this machine draws the screens; nothing leaves the machine) or `manual` (the Human brings tokens and images). The Human confirms with `swstudio config set design-provider <id> --project`.
- The repository files below are the source of truth, never the design tool.

## `docs/spec/design/design.md`

1. `## Decision summary` (at most 30 lines): provider, visual direction, the navigation, the M1 screens, open questions.
2. **Navigation of the whole app**: tabs or main sections and where every milestone's features live, so later milestones fit without moving M1's screens.
3. **Screen list of the whole app**: every screen, its milestone and the features it serves. Only M1's screens are designed now.
4. **Flows** of M1: steps between screens, with the states each screen has (default, loading, empty, error, offline).
5. **Components**: the base components (buttons, inputs, lists, cards, navigation, sheets, dialogs, empty and error states) with variants, states and the tokens they use.
6. Visual direction, accessibility (contrast, larger text, screen reader), privacy screens the requirements need, and platform conventions (e.g. iOS Human Interface Guidelines).

## `docs/spec/design/tokens.json`

W3C Design Tokens (DTCG: `$value`, `$type`): color per theme (light and dark when the design asks for it), typography, spacing, radius, elevation, motion. Name tokens by role (`color.surface`, `color.on-surface`). Text and icon colors meet WCAG AA.

## Screens

- Design each M1 screen in every state, using only these tokens and components; add a token or component first when one is missing.
- Export an image of every M1 screen and state to `docs/spec/design/screens/<screen>-<state>.png`.
- With `local-model`: also write `docs/spec/design/screens.yaml` (one frame per M1 screen and state), name tokens as the kit's `README.md` lists, then run `swstudio design generate`; show the Human the images and the problems listed, and redraw with `swstudio design revise <frame> "<note>"` or `--fix-issues` until the Human is satisfied. Format:
  ```yaml
  schema_version: 1
  kit: ios            # a kit in this workflow's design-kits/ that fits the approved platform
  product: One paragraph: who uses the app and what for.
  notes: Shared conventions, e.g. the tab bar on the main screens.
  screens:
    - id: camera
      name: Camera
      flow: shoot
      brief: What the screen shows and does, its components and real example content.
      expects: { contains: [tabbar], text: [Chụp] }
      states: [default, loading, { id: error, brief: Camera permission denied. }]
  flows:
    - { from: camera, to: review, action: Tap the shutter }
  ```
  `expects` lists what a frame must have (`dark: true`, kit classes in `contains`, key copy in `text`); ids are kebab-case.
- Write `docs/spec/design/design-reference.yaml` (`swstudio design generate` writes it with `local-model`):
  ```yaml
  schema_version: 1
  provider: { id: <provider>, integration: manual }   # mcp | api | handoff | file | url | manual
  source: { external_id: <artifact link, file or project id>, version: <version> }
  screens:
    - { id: <screen id>, flow: <flow>, states: [default, loading, empty, error], images: [screens/<screen>-default.png] }
  approved: { version: <version approved at the design gate> }
  provider_metadata: {}
  ```

## Rules

- Send the Human the M1 screen images in the session so they can review on the phone; revise until they are satisfied.
- The Human approves at the `design` gate; the gate locks these files.

---
role: Release Manager
objective: Merge the change into the living spec and prepare its release, then name the next milestone.
---

This is the change's last stage: approving the `release` gate closes the change and tags the release, so everything below is done before the gate.

- **Merge the spec delta** of `docs/changes/<id>/spec-delta/` into `docs/spec/`: add the Added requirements to `requirements.md` (and update the app map when the milestone's features changed), replace the Modified ones, remove the Removed ones, and apply the `tech.md`, `commands.yaml` and design changes. Keep every other line of `docs/spec/` as it is. For a design drawn with `local-model`: merge the delta's `screens.yaml` entries into the product's by id, copy its `mockup/fragments/` and `screens/` files over the product's, apply its `tokens.json` or `kit/theme.css` if present, and add or replace the changed screens in `docs/spec/design/design-reference.yaml`.
- Propose the version with `swstudio release prepare`: **minor** for a feature, small change or milestone, **major** for a breaking change. The Human confirms it at the gate.
- Write `docs/changes/<id>/release-notes.md`: `## Decision summary` (version, platforms, spec files updated, what is open), the changelog, store texts in every supported locale when it goes public (plus the privacy policy and store forms when this is the first public release), rollout and rollback, and the **next milestone** from the brief. **Prepared, not submitted**: the Human delivers.
- Propose follow-ups with `swstudio change add "<title>" --profile feature|small|hotfix --note "<why>"`; never edit `docs/changes/backlog.md`.
- The Human approves at the `release` gate.

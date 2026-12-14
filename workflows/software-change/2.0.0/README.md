# Workflow `software-change@2.0.0`

The next milestone, or one feature or small change, after the product's release (D-067, D-112). Defined in [`workflow.yaml`](workflow.yaml); started by `swstudio change new "<title>"` after the product's `release` gate.

- `kind: change`: never offered by `swstudio new`. Paths use `{change}`, bound to the change id by the engine: every artifact lives in `docs/changes/<id>/`, spec changes in `docs/changes/<id>/spec-delta/`, and `docs/spec/` is updated only at `release`, the last stage, so the release tag holds the closed change.
- Stages: `scope` → `design-delta` (or **Skipped**) → gate `change-scope` (scope and design together) → `plan` (technical delta + tasks) → `build` → `verify` (quality, regression) → `security` (read-only audit) → gate `accept` → `release` (merges the delta) → gate `release`.
- A change that alters the shared architecture of `docs/spec/tech.md` says so in `scope.md`, and the Human agrees at `change-scope`; nothing changes the architecture silently.
- The `release` approval tags `gate/<id>/release-<n>`; the next change starts from the newest release tag.

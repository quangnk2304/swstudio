# Workflow `software-hotfix@2.0.0`

An urgent fix to a released product (D-067, D-112): `swstudio change new "<title>" --profile hotfix`. Reproduce → fix with a regression test → review → release (the only gate, and the last stage). Files live in `docs/changes/<id>/`. `kind: change`. Reads the product's `docs/spec/requirements.md`, `tech.md` and `commands.yaml` (`software@2.0.0`).

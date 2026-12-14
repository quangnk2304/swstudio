# StarterApp — agent guide

SwiftUI app for iPhone/iPad (iOS 17+), Swift 6 strict concurrency, Xcode 27.1.

<!-- TEMPLATE-ONLY BEGIN -->
**This repository is the iOS starter template.** To start a new app, do not rename anything by hand:
follow "Create a new project" in [AI/workflows.md](AI/workflows.md).
<!-- TEMPLATE-ONLY END -->

Read before changing code (these are the only rule documents; they win over anything else):

- [AI/architecture.md](AI/architecture.md) — modules, layers, boundaries, environments, configuration.
- [AI/rules.md](AI/rules.md) — conventions, testing rules, definition of done, what needs approval.
- [AI/workflows.md](AI/workflows.md) — step-by-step: create/modify/remove a feature, fix a bug, add a platform.

Sample features: `Example` (Notes CRUD) and `Auth` (login/logout with a dummy provider, extensible to a backend or
Firebase — see "Auth" in `AI/architecture.md`). Demo account: `demo@example.com` / `password123`.

Project skills (`.claude/skills/`, thin wrappers over `AI/workflows.md`): `verify` (definition of done),
`new-feature`, `remove-feature`, `fix-bug`.
<!-- TEMPLATE-ONLY BEGIN -->
Template only: `new-project` (create an app from this template).
<!-- TEMPLATE-ONLY END -->
`.claude/settings.json` pre-approves the exact routine commands (`make validate`, `make build|test|test-ui ENV=<env>`,
validate/create-feature scripts, read-only git, `git add`) and asks before `git commit`, push, archive, feature removal
and Edit/Write of `.pbxproj`/`.xcscheme`. Its deny list is best effort; `.claude/hooks/guard-bash.sh` blocks recursive
`rm` of `/` or `~`, force pushes and `git … --output` in any form (self-test: `.claude/hooks/guard-bash.sh --self-test`).

Everyday commands (always through the Makefile):

```bash
make build ENV=dev        # dev | staging | production
make test ENV=dev         # unit tests (iOS Simulator)
make test-ui ENV=dev      # UI smoke tests on iPhone + iPad
make validate             # settings, config files, module boundaries
```

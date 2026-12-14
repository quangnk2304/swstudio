# CLAUDE.md

Read [`AGENTS.md`](AGENTS.md) first. Its rules apply to Claude Code in full.
The specification is [`docs/studio/SPEC.md`](docs/studio/SPEC.md); the backlog is [`docs/studio/BACKLOG.md`](docs/studio/BACKLOG.md).

## Milestone discipline

Implement exactly one milestone at a time. Never start the next milestone without explicit instruction.

### Before coding

1. State the milestone goal.
2. Inspect the affected modules.
3. Identify architectural boundary risks.
4. Identify the tests required.
5. Confirm the milestone does not pull later-version work forward.

### After coding

1. Run tests: `pnpm test`.
2. Run build and typecheck: `pnpm build && pnpm typecheck`.
3. Review Core for domain-specific leakage.
4. Review CLI for business-logic leakage.
5. Review Application Layer boundaries (structured results, no terminal strings).
6. Review path/state safety where relevant.
7. Update docs (`ARCHITECTURE.md`, `DECISIONS.md`, `BACKLOG.md` status).
8. Summarize changed files and known limitations.
9. Create one focused local commit for the milestone, including docs.
10. Push and open a focused PR only when a remote, auth and PR tooling exist; otherwise report the local commit. Never create a remote or credentials without user-provided details.
11. Stop.

## Commands

```bash
pnpm install
pnpm build      # tsc -p tsconfig.build.json → dist/
pnpm typecheck  # tsc --noEmit over src + tests
pnpm test       # vitest run
node dist/cli/index.js --help
```

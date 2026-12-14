# AI Software Studio

`swstudio` is a CLI that takes a software project from idea to release with Claude Code. The AI does the work of each stage; you decide at the gates.

- **Stages with files as results**: brief, requirements, tech, design, plan, build, verify, security, accept, ship.
- **5 Human Gates**: `scope`, `spec`, `design`, `accept`, `release`. The AI cannot approve a gate; you do, by typing `/swstudio-approve <gate>`.
- **Milestone by milestone**: the whole app is mapped first, then built one working milestone at a time.
- **State in your repository**: each project is its own git repository, with its state in `.swstudio/`.

The studio assumes no platform, technology or design tool. It bundles optional Flutter and native iOS starters.

## Requirements

- Node.js 22.13 or later, pnpm, git
- [Claude Code](https://claude.com/claude-code) 2.1.85 or later, with your own account
- Optional: `gh`, `gitleaks`, `osv-scanner`, `semgrep`, `trivy`

Developed and used on macOS. Linux and Windows are not tested.

## Install

Run these in the folder where you cloned this repository:

```bash
pnpm install
pnpm build
pnpm add -g "link:$PWD"
mkdir -p ~/Projects
swstudio setup --projects-root ~/Projects
```

If pnpm says its global bin directory is not in PATH, run `pnpm setup` once and open a new terminal. Keep the cloned folder: the global `swstudio` command runs from it. `swstudio doctor` checks the machine again at any time.

Prompts and the AI's documents are in Vietnamese by default. For English:

```bash
swstudio config set language en
```

## First project

```bash
swstudio new --workflow software --name "Cafe Spot" --input idea="Find quiet cafes to work from"
cd ~/Projects/cafe-spot
swstudio work
```

`swstudio work` opens a Claude session on the current stage. See [Getting Started](docs/guides/GETTING_STARTED.md), or the [example flow in Vietnamese](docs/guides/lean-flow-example.md).

## Good to know

- Generated projects let Claude Code edit files without asking (`acceptEdits`) and add the Context7 docs server in `.mcp.json`. Review `.claude/settings.json` and `.mcp.json` in your project and change what you do not want.
- Work in Claude Code uses your own Claude plan or API credits.

## Development

```bash
pnpm build
pnpm typecheck
pnpm test
```

[Specification](docs/studio/SPEC.md) · [Architecture](docs/studio/ARCHITECTURE.md) · [Decisions](docs/studio/DECISIONS.md) · [Backlog](docs/studio/BACKLOG.md) · [Agent rules](AGENTS.md)

## License

[MIT](LICENSE)

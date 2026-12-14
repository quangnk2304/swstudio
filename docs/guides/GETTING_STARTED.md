# Getting Started

AI Software Studio is a CLI, `swstudio`, that takes a project through a workflow of stages, artifacts and Human Gates.

## 1. Install

Requirements: Node.js 22.13+, pnpm, git.

```bash
git clone <this repository> ai-software-studio
cd ai-software-studio
pnpm install
pnpm build
pnpm add -g "link:$PWD" # puts `swstudio` on your PATH (pnpm 12 has no `pnpm link --global`)
```

The global `swstudio` is a symlink to this checkout: after `pnpm build`, it runs the new code.
If pnpm says the global bin directory is not in PATH, run `pnpm setup` once and open a new terminal.
To remove it later: `pnpm remove -g ai-software-studio`.

## 2. Configure

The quickest way is `swstudio setup --projects-root ~/Projects`: it writes the config below when it is missing (with this repository's `workflows/`), then runs `swstudio doctor`, which checks Claude Code (2.1.85 or later), git, `gh` and that `swstudio` is on PATH. Or create `~/.config/swstudio/config.yaml` yourself:

```yaml
projects_root: ~/Projects                # where new projects are created (must exist)
workflow_roots:
  - ~/ai-software-studio/workflows          # this repository's workflows/ folder
```

- Relative paths are resolved against the config file's directory, and `~` is expanded.
- To use a different file, set `SWSTUDIO_CONFIG=/path/to/config.yaml`.
- Keep `projects_root` outside this repository. Each product is its own git repository.

Each new project also gets a Claude Code layer: a managed block in `CLAUDE.md`, `.claude/settings.json` with the studio's hooks, skill `swstudio-stage`, and slash commands. The AI may run `swstudio next` but never approves: you approve a gate in a Claude session by typing `/swstudio-approve <gate>`, or by running `swstudio approve` in your own terminal. `swstudio work` opens a Claude Desktop session on the current stage (`--terminal` for Claude Code in the terminal), and `swstudio claude sync` refreshes the Claude config.

## 3. Create your first project

```bash
mkdir -p ~/Projects
swstudio new
```

Choose a workflow (for example `software@2.0.0`; deprecated versions are not offered), then give a project name and the workflow's bootstrap inputs. To do it non-interactively:

```bash
swstudio new --workflow software --name "Cafe Spot" --input idea="Find quiet cafes to work from"
cd ~/Projects/cafe-spot
```

## 4. Daily loop

**Easiest:** work in a Claude Code session (Claude Desktop's Code tab, or Remote Control from the phone with `swstudio remote`). Claude runs the commands below; you approve gates with `/swstudio-approve <gate>`.

| Command | What it does |
|---------|--------------|
| `swstudio status` | Shows the stage, status, pending gate, missing artifacts and the next action |
| `swstudio next` | Checks the stage's artifacts, then advances, or stops at the stage's Human Gate |
| `swstudio approve [gate]` | Approves the pending Human Gate and advances; `approve <gate>` on a gate whose files changed after approval approves it again |
| `swstudio explain [stage]` | Explains a stage: purpose, inputs, expected outputs, gate, suggested action |
| `swstudio prompt [stage] [--copy]` | Builds the Prompt Package for a stage (instruction + relevant files + approved decisions); `--copy` puts it on the clipboard |
| `swstudio config set language <en\|vi> [--project]` | Language for prompts and the AI's artifacts (default `vi`); `--project` sets it for this project only; `prompt --lang en` overrides it once |
| `swstudio --help` | Lists all commands |

Commands work from any directory inside a project: the studio walks up to find `.swstudio/project.yaml`. Inside a linked git worktree of the project they use the main worktree's `.swstudio/`, so every worktree shares one state.

Only one state-changing command runs at a time: a second one fails with "project busy" (`.swstudio/lock`). One machine drives a project at a time; if state was last written on another machine and this checkout has uncommitted studio changes, commands stop instead of overwriting.

## 5. What lives in a project

```text
cafe-spot/
├── .swstudio/project.yaml   # identity + exact workflow version binding
├── .swstudio/state.yaml     # canonical state; do not hand-edit
├── .swstudio/history.jsonl  # append-only audit log
├── AI_STATUS.md             # generated summary; never edited, never read back
└── docs/...                 # the stage artifacts you create
```

`swstudio new` makes the first commit on `main` and continues on the branch `swstudio/product`. There, `next` commits each stage's files, and `approve` commits and tags the approval (`gate/product/<gate>-1`, `-2` after a re-approval). The studio never commits to other branches, and skips (with a notice) when other files have uncommitted changes. Merge `swstudio/product` into `main` yourself whenever you like.

When you change a file of an approved stage, its gate becomes **stale**: `status` shows it, and `next` refuses until you review the change and run `swstudio approve <gate>` again (or restore the file).

## 6. Workflows and versions

- A project binds an exact workflow version, such as `software@2.0.0`. It is never migrated silently.
- A version marked `deprecated` keeps running the projects bound to it (shown as "deprecated" in `swstudio status`) but is not offered for new projects; `--workflow software` picks the newest non-deprecated version.
- There is no migration between workflow versions: a project stays on the version it was created with; start a new project to use a newer one.
- Versions live side by side: `workflows/<id>/<version>/workflow.yaml`. Identity comes from the manifest's `id` and `version`, not from folder names.
- An invalid or duplicated workflow is reported as a warning and skipped; other workflows keep working.

/** What `new` and `claude sync` generate into a project (UPGRADE_PLAN §8b, D-062). */

import { AGENT_FILES } from "./agents.js";
import { WORKFLOW_FILES } from "./workflow-assets.js";

const HUMAN_ONLY = ["approve", "reject", "reopen", "distribute"] as const;
/** The command each Human-only action runs (`distribute` is `release distribute`, D-113). */
const shellOf = (a: (typeof HUMAN_ONLY)[number]) => (a === "distribute" ? "swstudio release distribute" : `swstudio ${a}`);

/** `CLAUDE.md` studio block: always-true rules only, ≤ 40 lines (UPGRADE_PLAN §10). */
export const CLAUDE_BLOCK = `# AI Software Studio (swstudio)

This project is driven by an swstudio workflow. Its state lives in \`.swstudio/\`; \`AI_STATUS.md\` shows where it stands.

## Rules
- Start with \`swstudio status\`, then \`swstudio prompt\` for the current stage's Prompt Package, and follow it.
- Write only the files the Prompt Package lists as outputs (plus code in build stages).
- Never edit \`.swstudio/\` by hand.
- Never run \`swstudio approve\`, \`reject\`, \`reopen\` or \`release distribute\` on your own. Only the Human does, by typing \`/swstudio-approve <gate>\` (or just \`duyệt <gate>\`), \`/swstudio-reject <gate> <reason>\` (\`trả lại <gate> <reason>\`), \`/swstudio-reopen <stage>\` or \`/swstudio-distribute <platform>\` (\`gửi build <platform>\`); the hook then tells you the one command to run.
- You may run \`swstudio next\` when a stage's outputs are done; it never passes a gate.
- Run each \`swstudio\` command on its own: no pipes, \`&&\`, redirects or \`cd\` in the same call (a sandboxed run lets only a lone \`swstudio\` command write the studio's state).
- To run the workflow with the agent team (\`.claude/agents/swstudio-*.md\`), use skill \`swstudio-run\`; for one stage done together, \`swstudio-stage\`.
- At a gate, stop: run \`swstudio review --short\` and post it as it is (every Needs you item, open question and the checklist), then wait for the Human. Run \`swstudio review\` when the Human asks for the full summaries.
- A doubt that does not block the work: record it as an Assumption under *Open questions* in the artifact.
- Respond and write artifacts in the language the Prompt Package names.

## Secrets
- Never commit secrets, keys or tokens, and never read or write \`.env\` files; \`.env.example\` lists variable names only.
- Secrets live in the macOS Keychain or a password manager CLI; the Human provides them.
`;

const hook = (command: string, extra: Record<string, unknown> = {}) => ({ type: "command", command, timeout: 10, ...extra });

/**
 * Studio part of `.claude/settings.json`. approve/reject/reopen are not denied here: a deny rule
 * would also block the Human's granted call. The `PreToolUse` hook and the CLI check the grant (D-062).
 */
export const STUDIO_SETTINGS = {
  $schema: "https://json.schemastore.org/claude-code-settings.json",
  permissions: {
    defaultMode: "acceptEdits",
    allow: [
      ...["status", "prompt", "explain", "next", "check", "review", "tasks", "change list", "change status", "change add", "design generate", "design revise"].map((c) => `Bash(swstudio ${c}*)`),
      // Exactly the studio's generated workflows (P4).
      "Workflow(swstudio-stage)",
      "Workflow(swstudio-implement)",
    ],
    deny: [
      "Edit(**/.swstudio/**)",
      "Write(**/.swstudio/**)",
      "Bash(*.swstudio/grants*)",
      "Bash(swstudio hook*)",
      "Edit(~/.claude/projects/**)",
      "Write(~/.claude/projects/**)",
      "Read(**/.env)",
    ],
  },
  // Workflows plan few agents per run (UPGRADE_PLAN §10); the Human can raise it in their own settings.
  workflowSizeGuideline: "small",
  hooks: {
    SessionStart: [{ hooks: [hook("swstudio hook session-start")] }],
    UserPromptSubmit: [{ hooks: [hook("swstudio hook user-prompt-submit")] }],
    PreToolUse: [
      {
        matcher: "Bash",
        hooks: HUMAN_ONLY.map((a) => hook("swstudio hook pre-tool-use", { if: `Bash(*${shellOf(a)}*)` })),
      },
      // Agent write scopes (D-069, D-080): checks Edit and Write calls of the studio's agents only.
      { matcher: "Edit|Write|MultiEdit|NotebookEdit", hooks: [hook("swstudio hook write-scope")] },
    ],
  },
};

export const STUDIO_MCP = {
  mcpServers: { context7: { type: "http", url: "https://mcp.context7.com/mcp" } },
};

const humanCommand = (action: (typeof HUMAN_ONLY)[number], hint: string, run: string) => `---
description: Human only. ${action[0]!.toUpperCase()}${action.slice(1)} with a one-time swstudio grant.
argument-hint: ${hint}
disable-model-invocation: true
allowed-tools: Bash(${shellOf(action)}*)
---
The Human typed this command, and a hook recorded a one-time grant for it.
${run} once and report the result. If it is refused, show the reason to the Human; do not retry with other arguments.
If this studio version has no \`${shellOf(action)}\` command yet, say so.
`;

/** Files the studio owns: overwritten by `claude sync`, never edited by hand. */
export const STUDIO_FILES: Record<string, string> = {
  ...AGENT_FILES,
  ...WORKFLOW_FILES,
  // Coordinator (UPGRADE_PLAN §5): the interactive session itself, never a subagent.
  ".claude/skills/swstudio-run/SKILL.md": `---
name: swstudio-run
description: Run this project's swstudio workflow with the agent team, stage after stage, stopping at every Human Gate. Use when the Human asks to run, continue or automate the workflow; for one stage done together, use swstudio-stage.
---
You are the coordinator. You dispatch work to the stage's agent; you never do a stage's work yourself, and you never approve, reject or reopen.

Loop:
1. Run \`swstudio status\`. Stop when the workflow is COMPLETED.
2. If a gate is waiting, a gate is stale, or the status names a rejection you cannot act on: run \`swstudio review --short\`, post it as it is, and stop. Only the Human types \`duyệt <gate>\` (\`/swstudio-approve <gate>\`), \`trả lại <gate> <reason>\` (\`/swstudio-reject …\`) or \`/swstudio-reopen <stage>\`; when they ask for more, run \`swstudio review\` or send the file.
3. Run \`swstudio prompt\`. Its Project section names the stage's agent (\`swstudio-<agent>\`). A stage without an agent is the Human's: ask them and stop.
4. Document stages: run the saved workflow \`swstudio-stage\` with args \`{ agent: "<agent id>", prompt: "<the full Prompt Package>" }\` (one run = one stage). If workflows are unavailable, delegate to the subagent directly with the same Prompt Package.
5. Implementation stages: run \`swstudio tasks --json\` and start the saved workflow \`swstudio-implement\` with args \`{ tasks: <pending>, integrationBranch, line, maxRounds, concurrency }\` from it. If there is no Workflow tool (dynamic workflows are off; on Pro the Human turns them on in \`/config\`), do the same loop yourself, one task at a time in plan order, with the integration branch checked out here: call the Agent tool for \`swstudio-implementer\` with \`isolation: "worktree"\` (Claude Code creates the worktree from this checkout; never let an agent run \`git worktree add\`, which the sandbox blocks). Give it the task (id, title, refs, acceptance tests) and tell it to \`git switch -c swstudio/task-<line>-<id>\` (or switch to it on a later round), write the failing tests first, run \`swstudio check --no-commands\` and the test commands of \`docs/spec/commands.yaml\`, and commit. Then give \`swstudio-reviewer\` (no worktree) that branch to review from \`git diff <integration branch>...<task branch>\`, in its two passes. Send must-fix findings back to the implementer, at most \`maxRounds\` rounds: a pass is \`done\`, otherwise \`blocked\`. For each result: \`done\` → merge its branch into the integration branch here (\`git merge --no-ff <branch>\`), run \`swstudio check\`, then \`swstudio tasks set <id> done --branch <branch> --rounds <n>\`; \`blocked\` → \`swstudio tasks set <id> blocked --note "<why>"\` and stop for the Human. Never tick boxes in \`tasks.md\`: it is gate-locked. When no task is pending, write the stage's report.
6. When the outputs are written: run \`swstudio check artifacts\` (and \`swstudio check trace\` when the stage has tasks). Send problems back to the same agent once; if they remain, stop and tell the Human.
7. Run \`swstudio next\` and go to 1.

Rules: do not run agents in parallel on the same files; never merge an integration branch (\`swstudio/<line>\`) into the base branch, the Human does; ask the Human whenever an agent reports a decision that is theirs; keep your own messages short (status, what was dispatched, what came back).
`,
  ".claude/skills/swstudio-stage/SKILL.md": `---
name: swstudio-stage
description: Work on the current swstudio stage together with the Human. Use when asked to do, continue or finish a stage of this project's workflow.
---
1. Run \`swstudio status\`. If a gate is waiting for approval, stop: run \`swstudio review --short\`, post it as it is, and ask the Human to type \`duyệt <gate>\` or \`trả lại <gate> <reason>\` (or \`/swstudio-approve\`, \`/swstudio-reject\`). Run \`swstudio review\` when they want the full summaries.
2. Run \`swstudio prompt\` and follow the Prompt Package exactly: inputs, outputs, required headings and stop conditions.
3. Ask the Human when a decision is theirs. Record doubts that do not block the work as Assumptions under *Open questions*.
4. When every output exists, run \`swstudio check artifacts\` and fix what it reports, then tell the Human the stage is done and run \`swstudio next\`.
5. Never run \`swstudio approve\`, \`reject\`, \`reopen\` or \`release distribute\` unless the hook says the Human just granted it.
`,
  // Design provider adapters (UPGRADE_PLAN §4.1, D-054): each knows how to create the design, read comments and export the repo files.
  ".claude/skills/swstudio-design-claude/SKILL.md": `---
name: swstudio-design-claude
description: Design adapter for projects whose design provider is claude-design. Use at the design and design-delta stages to build the design as claude.ai artifacts, read the Human's comments and export tokens and screens into docs/spec/design/.
---
1. Check the Prompt Package says \`Design provider: claude-design\`. If not, stop and use the adapter it names.
2. Design system: write \`docs/spec/design/tokens.json\` (DTCG) first, then create a Design System artifact from it (Artifact tool, \`quickstart\` with intent \`other\`) showing the tokens and base components.
3. Screens: create a Design artifact (\`quickstart\` with intent \`design\`) with one artboard per screen and state, using only the design system.
4. Give the Human the link to review and comment, on the phone if they like. Read comments with \`ArtifactComments\`, revise, answer in the thread, and repeat until the Human is satisfied.
5. Export every artboard as \`docs/spec/design/screens/<screen>-<state>.png\` (e.g. screenshot it in the built-in browser), and record the artifact links and version in \`design-reference.yaml\` (\`provider.id: claude-design\`, \`integration: url\`).
6. The artifacts are private claude.ai pages, so the design leaves this machine. If the Human needs it to stay local, stop and suggest \`manual\`.
7. After the gate, the repo files are the truth: implementation never reads the artifacts.
`,
  ".claude/skills/swstudio-design-manual/SKILL.md": `---
name: swstudio-design-manual
description: Design adapter for projects whose design provider is manual. Use at the design and design-delta stages when the Human brings tokens and screen images from any tool.
---
1. Check the Prompt Package says \`Design provider: manual\`. If not, stop and use the adapter it names.
2. Ask the Human to place \`docs/spec/design/tokens.json\` (W3C DTCG: \`$value\`, \`$type\`) and one image per screen and state as \`docs/spec/design/screens/<screen>-<state>.png\`, exported from any tool.
3. Check what they placed: valid DTCG, tokens named by role, WCAG AA contrast, and every screen and state the brief and UX list. Report what is missing; never draw or invent screens yourself.
4. Write \`design-reference.yaml\` with \`provider.id: manual\` (or the tool the Human names) and \`integration: file\`.
5. Nothing leaves this machine: never upload these files anywhere.
`,
  ".claude/skills/swstudio-design-stitch/SKILL.md": `---
name: swstudio-design-stitch
description: Design adapter for projects whose design provider is stitch (Google Stitch). Use at the design and design-delta stages to bring the Stitch design into docs/spec/design/.
---
1. Check the Prompt Package says \`Design provider: stitch\`. If not, stop and use the adapter it names.
2. The Human designs in Stitch (stitch.withgoogle.com) from \`DESIGN.md\`: give them a short prompt per screen built from the brief, the UX states and the design system. Never sign in, create keys or upload files for them.
3. If a Stitch MCP server is connected in this Claude Code session, use it to list the project and export every screen (HTML and screenshot) and the design tokens. Otherwise ask the Human to export them from Stitch into \`docs/spec/design/stitch/\` (one HTML file and one PNG per screen and state).
4. Put one image per screen and state at \`docs/spec/design/screens/<screen>-<state>.png\` (screenshot the exported HTML in the built-in browser when there is no PNG) and keep the exported HTML under \`docs/spec/design/stitch/\` for implementation.
5. Write \`docs/spec/design/tokens.json\` (W3C DTCG, tokens named by role) from the Stitch theme, check WCAG AA contrast, and report every screen or state the brief and UX list that is missing; never draw missing screens yourself.
6. Write \`design-reference.yaml\` with \`provider.id: stitch\`, \`integration: mcp\` or \`file\`, and the Stitch project link in \`source.external_id\`.
7. The design is made on Google's service, so it leaves this machine. If the Human needs it to stay local, stop and suggest \`manual\` or \`local-model\`.
`,
  ".claude/skills/swstudio-design-local/SKILL.md": `---
name: swstudio-design-local
description: Design adapter for projects whose design provider is local-model. Use at the design and design-delta stages: a model on this machine draws the screens from the design system and a kit, so redrawing costs no Claude tokens.
---
1. Check the Prompt Package says \`Design provider: local-model\`. If not, stop and use the adapter it names.
2. Design system (you, once): write \`docs/spec/design/tokens.json\` with the token names the kit reads (see \`design-kits/<kit>/README.md\` in the workflow files), optionally \`docs/spec/design/kit/theme.css\` to give the app its own look, and \`docs/spec/design/screens.yaml\`: the product, every screen with its states and a brief each, and the flows (format in the stage rules).
3. Design (the local model): run \`swstudio design generate\`. It starts the model, draws every frame, stops the model, and writes the gallery, \`screens/<screen>-<state>.png\`, the layout check and \`design-reference.yaml\`. It takes a few minutes; do not draw screens yourself.
4. Show the Human the gallery (\`docs/spec/design/mockup/gallery.html\`) and the problems the command listed. Redraw with \`swstudio design revise <frame> "<the Human's words>"\` or \`--fix-issues\`; after a token or theme change, \`swstudio design generate --assemble-only\`. Repeat until the Human is satisfied.
5. If the command reports the model is not configured or its drive is missing, stop and show the Human its message; never download a model or change the local-model settings yourself.
6. Nothing leaves this machine. After the gate, the repo files are the truth.
`,
  ".claude/commands/swstudio-approve.md": humanCommand("approve", "[gate]", "Run `swstudio approve $ARGUMENTS`"),
  ".claude/commands/swstudio-reject.md": humanCommand("reject", "<gate> <reason>", 'With the gate and reason from "$ARGUMENTS", run `swstudio reject <gate> --reason "<reason>"`'),
  ".claude/commands/swstudio-reopen.md": humanCommand("reopen", "<stage>", "Run `swstudio reopen $ARGUMENTS`"),
  ".claude/commands/swstudio-distribute.md": humanCommand("distribute", "<platform>", "Run `swstudio release distribute $ARGUMENTS`"),
  ".claude/commands/swstudio-status.md": `---
description: Short swstudio status of this project.
allowed-tools: Bash(swstudio status*)
---
Run \`swstudio status\` and summarize it in at most three lines: stage, status, and what the Human or the AI does next.
`,
};

export const ENV_EXAMPLE = "# Names of the environment variables this project needs. Values never go into git:\n# keep them in the Keychain or a password manager and export them locally.\n";

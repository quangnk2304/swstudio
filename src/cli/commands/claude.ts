import type { Command } from "commander";
import {
  HOOK_EVENTS,
  runDoctor,
  runHook,
  unreadableHookInput,
  runSetup,
  StudioError,
  syncClaudeConfig,
  workSession,
  type DoctorReport,
  type HookEvent,
  type HookInput,
} from "../../application/index.js";
import type { CliRun } from "../program.js";

export function renderDoctor(report: DoctorReport): string {
  const lines = report.checks.map((c) => `${c.ok ? "✓" : c.level === "error" ? "✗" : "!"} ${c.id.padEnd(17)} ${c.detail}${c.ok ? "" : `\n    ${c.fix}`}`);
  return `${lines.join("\n")}\n${report.ok ? "Ready." : "Fix the ✗ items above."}\n`;
}

const REMOTE_HINTS = `
Optional, to work from the phone (UPGRADE_PLAN §7.1):
  - Claude Desktop > Settings > Code: turn on "Use this computer from your phone and claude.ai" and add your projects folder.
  - In Claude Code run /config and turn on push notifications.
  - In claude.ai account settings turn on Trusted Devices.
  - Keep the Mac awake while sessions run (Desktop keep-awake or \`caffeinate\`).
  - Open coordinator sessions on Opus.
Optional scanners for the security stages: semgrep, trivy, osv-scanner, gitleaks (e.g. \`brew install gitleaks\`).
`;

export function registerClaudeCommands(program: Command, run: CliRun): void {
  const { io } = run;
  const claude = program.command("claude").description("Manage the project's Claude Code config");
  claude
    .command("sync")
    .description("Merge the studio's Claude config (CLAUDE.md block, settings, hooks, skills, commands, .mcp.json) into the project")
    .option("--from <starter>", "also merge a starter's Claude config (after copying the starter)")
    .option("--check", "only report what would change")
    .action((options: { from?: string; check?: boolean }) => {
      const result = syncClaudeConfig(io, { from: options.from, apply: !options.check });
      if (result.changes.length === 0) {
        io.out("Claude config is in sync.\n");
        return;
      }
      const verb = result.applied ? { create: "created", update: "updated" } : { create: "would create", update: "would update" };
      io.out(result.changes.map((c) => `  ${verb[c.change]} ${c.path}`).join("\n") + "\n");
      if (!result.applied) run.exitCode = 1;
    });

  program
    .command("hook", { hidden: true })
    .argument("<event>", HOOK_EVENTS.join(" | "))
    .argument("[agent]", "for write-scope: the agent whose files are checked")
    .description("Claude Code hook entry point (called by the generated settings)")
    .action(async (event: string, agent?: string) => {
      if (!(HOOK_EVENTS as readonly string[]).includes(event)) {
        throw new StudioError("InputInvalid", { what: `Unknown hook event "${event}".`, why: `Known events: ${HOOK_EVENTS.join(", ")}.`, next: "Run `swstudio claude sync` to regenerate the hooks." });
      }
      let output;
      try {
        output = runHook(io, event as HookEvent, JSON.parse((await io.readStdin?.()) ?? "{}") as HookInput, agent);
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        output = unreadableHookInput(event as HookEvent);
      }
      if (output) io.out(`${JSON.stringify(output)}\n`);
    });

  program
    .command("doctor")
    .description("Check what the studio needs on this machine (config, Claude Code version, git, gh)")
    .action(() => {
      const report = runDoctor(io);
      io.out(renderDoctor(report));
      if (!report.ok) run.exitCode = 1;
    });

  program
    .command("setup")
    .description("First run: create the user config, then check this machine (re-runnable)")
    .option("--projects-root <folder>", "where projects live (asked when the config does not exist yet)")
    .action(async (options: { projectsRoot?: string }) => {
      let projectsRoot = options.projectsRoot;
      if (projectsRoot === undefined && io.ask) {
        try {
          return report(runSetup(io, {}));
        } catch (error) {
          if (!(error instanceof StudioError) || error.code !== "InputInvalid") throw error;
          projectsRoot = (await io.ask("Folder for your projects: ")).trim();
        }
      }
      report(runSetup(io, { projectsRoot }));
      function report(result: ReturnType<typeof runSetup>): void {
        io.out(`${result.created ? "Created" : "Using"} config ${result.configPath}\n\n${renderDoctor(result.doctor)}${REMOTE_HINTS}`);
        if (!result.doctor.ok) run.exitCode = 1;
      }
    });

  program
    .command("work")
    .description("Work on the current stage with Claude: open Claude Desktop (default) or Claude Code in this terminal")
    .option("--desktop", "open a new Claude Desktop session (the prompt is prefilled; press send)")
    .option("--terminal", "start Claude Code in this terminal")
    .action((options: { desktop?: boolean; terminal?: boolean }) => {
      if (options.desktop && options.terminal) {
        throw new StudioError("InputInvalid", { what: "Pass either --desktop or --terminal.", why: "A session opens in one place.", next: "Run `swstudio work --desktop` or `swstudio work --terminal`." });
      }
      const session = workSession(io);
      if (options.terminal) {
        if (!io.exec) {
          io.out(`Run in ${session.root}:\n  ${session.terminal.command} ${JSON.stringify(session.terminal.args[0])}\n`);
          return;
        }
        run.exitCode = io.exec(session.terminal.command, session.terminal.args, session.root);
        return;
      }
      io.openUrl?.(session.desktopUrl);
      io.out(`Opening Claude Desktop for stage ${session.stage}. Confirm the folder, then press send.\n  ${session.desktopUrl}\n`);
    });
}

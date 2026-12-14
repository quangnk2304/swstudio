import { createRequire } from "node:module";
import { Command } from "commander";
import { registerAssistedCommands } from "./commands/assisted.js";
import { registerChangeCommands } from "./commands/change.js";
import { registerCheck } from "./commands/check.js";
import { registerClaudeCommands } from "./commands/claude.js";
import { registerConfig } from "./commands/config.js";
import { registerDesign } from "./commands/design.js";
import { registerRelease } from "./commands/release.js";
import { registerNew } from "./commands/new.js";
import { registerProjectCommands } from "./commands/project.js";
import { registerRunCommands } from "./commands/run.js";
import type { CliIO } from "./io.js";

// Resolves from both src/cli and dist/cli.
const { version } = createRequire(import.meta.url)("../../package.json") as { version: string };

export interface CliRun {
  io: CliIO;
  exitCode: number;
}

export function createProgram(run: CliRun): Command {
  const program = new Command()
    .name("swstudio")
    .description("AI Software Studio — workflow-driven projects with explicit state, artifacts and Human Gates.")
    .version(version)
    // Options belong to the command they follow: `check trace --json` gives --json to trace; `--product` goes first.
    .enablePositionalOptions()
    .option("--product", "act on the product instead of the active change")
    .exitOverride()
    .configureOutput({ writeOut: run.io.out, writeErr: run.io.err })
    .hook("preAction", (cmd) => {
      if (cmd.opts()["product"]) run.io.line = "product";
    });
  registerNew(program, run);
  registerProjectCommands(program, run);
  registerAssistedCommands(program, run);
  registerCheck(program, run);
  registerChangeCommands(program, run);
  registerRunCommands(program, run);
  registerDesign(program, run);
  registerRelease(program, run);
  registerConfig(program, run);
  registerClaudeCommands(program, run);
  return program;
}

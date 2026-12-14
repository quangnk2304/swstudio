import { CommanderError } from "commander";
import { isStudioError } from "../application/index.js";
import type { CliIO } from "./io.js";
import { createProgram, type CliRun } from "./program.js";
import { renderError } from "./render-error.js";

/** Runs the CLI with user arguments (no node/script prefix) and returns the exit code. */
export async function runCli(argv: string[], io: CliIO): Promise<number> {
  const run: CliRun = { io, exitCode: 0 };
  try {
    await createProgram(run).parseAsync(argv, { from: "user" });
    return run.exitCode;
  } catch (error) {
    if (error instanceof CommanderError) return error.exitCode;
    // Ctrl+C inside an interactive prompt: exit quietly like a shell interrupt.
    if (error instanceof Error && error.name === "ExitPromptError") return 130;
    if (isStudioError(error)) {
      io.err(renderError(error));
      return 1;
    }
    io.err(`Unexpected error: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

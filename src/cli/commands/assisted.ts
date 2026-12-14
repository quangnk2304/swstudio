import type { Command } from "commander";
import { buildStagePrompt, explainStage, parseLanguage, type ArtifactPresence, type StageExplanation } from "../../application/index.js";
import type { CliRun } from "../program.js";

function list(items: ArtifactPresence[]): string {
  return items.length ? items.map((i) => `  [${i.present ? "x" : " "}] ${i.path}`).join("\n") : "  (none)";
}

export function renderExplanation(e: StageExplanation): string {
  const sections = [
    `${e.isCurrent ? "Current stage" : `Stage (current: ${e.currentStage})`}:\n  ${e.stage.name} (${e.stage.id}, ${e.stage.position}/${e.stage.total})`,
    `Purpose:\n  ${e.stage.purpose ?? "—"}`,
    `Agent:\n  ${e.agent ? `swstudio-${e.agent.id} (model ${e.agent.model})` : "none; the Human does this stage"}`,
    `Inputs:\n${list(e.inputs)}`,
    `Expected output:\n${list(e.outputs)}`,
    `Human Gate:\n  ${e.gate ?? "none"}`,
    `Suggested action:\n  ${e.suggestion}`,
  ];
  return `${sections.join("\n\n")}\n`;
}

/** Prints the Prompt Package, or copies it and prints where to save the AI's result. */
export function showPrompt(run: CliRun, stage: string | undefined, copy: boolean, lang?: string): void {
  const { io } = run;
  const { package: pkg, text } = buildStagePrompt(io, stage, lang === undefined ? undefined : parseLanguage(lang));
  if (!copy) {
    io.out(text);
    return;
  }
  try {
    if (!io.copy) throw new Error("no clipboard in this environment");
    io.copy(text);
  } catch (error) {
    // No clipboard (Linux without xclip/wl-copy, SSH): print the package instead of failing.
    io.err(`Could not copy to the clipboard (${error instanceof Error ? error.message : String(error)}); printing the Prompt Package instead.\n`);
    io.out(text);
    return;
  }
  const missing = pkg.context.filter((c) => c.content === null).map((c) => c.path);
  io.out(
    `Copied the Prompt Package for ${pkg.stage.id} (${text.length} characters).\n` +
      `Paste it into your AI, then save its result to: ${pkg.expectedOutputs.join(", ")}\n` +
      (missing.length ? `Note: context not found yet: ${missing.join(", ")}\n` : ""),
  );
}

export function registerAssistedCommands(program: Command, run: CliRun): void {
  program
    .command("explain")
    .argument("[stage]", "stage id (defaults to the current stage)")
    .description("Explain a stage: purpose, inputs, expected outputs, gate and suggested action")
    .action((stage?: string) => run.io.out(renderExplanation(explainStage(run.io, stage))));

  program
    .command("prompt")
    .argument("[stage]", "stage id (defaults to the current stage)")
    .option("-c, --copy", "copy the Prompt Package to the clipboard instead of printing it")
    .option("--lang <en|vi>", "language for this prompt only (default: project, then config)")
    .description("Build the Prompt Package (instruction + relevant context + decisions) for a stage")
    .action((stage: string | undefined, options: { copy?: boolean; lang?: string }) => showPrompt(run, stage, options.copy === true, options.lang));
}

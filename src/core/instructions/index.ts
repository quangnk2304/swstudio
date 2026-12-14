import { readFileSync } from "node:fs";
import { z } from "zod";
import { StudioError } from "../errors/index.js";
import { resolveInside, unsafePathReason } from "../fs/safe-path.js";
import { formatIssues, parseYamlText, type ParseResult } from "../fs/yaml.js";
import type { Manifest, Stage, Workflow } from "../workflow/schema.js";

/**
 * A Stage Instruction is Markdown with YAML front matter:
 *   ---
 *   role: …
 *   objective: …
 *   ---
 *   <rules and guidance in Markdown>
 * Expected outputs are not repeated here; they come from the manifest.
 */
export const InstructionFrontMatterSchema = z.strictObject({
  role: z.string().min(1),
  objective: z.string().min(1),
});

export interface Instruction {
  role: string;
  objective: string;
  body: string;
}

export function parseInstruction(text: string): ParseResult<Instruction> {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) return { ok: false, reason: "missing YAML front matter (--- role/objective ---)" };
  const yaml = parseYamlText(match[1]!);
  if (!yaml.ok) return yaml;
  const front = InstructionFrontMatterSchema.safeParse(yaml.value);
  if (!front.success) return { ok: false, reason: formatIssues(front.error) };
  return { ok: true, value: { ...front.data, body: match[2]!.trim() } };
}

function readInstruction(workflowDir: string, rel: string): ParseResult<Instruction> {
  let text: string;
  try {
    text = readFileSync(resolveInside(workflowDir, rel), "utf8");
  } catch (error) {
    return { ok: false, reason: (error as { code?: string }).code === "UnsafePath" ? "resolves outside the workflow directory" : "file not found" };
  }
  return parseInstruction(text);
}

/** Manifest-load validation: every referenced instruction exists inside the workflow dir and parses. */
export function validateInstructions(manifest: Manifest, workflowDir: string): string[] {
  return manifest.stages.flatMap((stage) => {
    if (stage.instruction === undefined || unsafePathReason(stage.instruction)) return [];
    const result = readInstruction(workflowDir, stage.instruction);
    return result.ok ? [] : [`stage "${stage.id}" instruction "${stage.instruction}": ${result.reason}`];
  });
}

export function loadInstruction(workflow: Workflow, stage: Stage): Instruction {
  if (stage.instruction === undefined) {
    throw new StudioError(
      "InstructionMissing",
      {
        what: `Stage "${stage.id}" has no Stage Instruction.`,
        why: `${workflow.id}@${workflow.version} does not define one for this stage, so there is no Prompt Package to build.`,
        next: "Do this stage by hand (see `swstudio explain`), or add an instruction to the workflow.",
      },
      { stage: stage.id },
    );
  }
  const result = readInstruction(workflow.dir, stage.instruction);
  if (!result.ok) {
    throw new StudioError("WorkflowInvalid", {
      what: `Stage Instruction ${stage.instruction} of ${workflow.id}@${workflow.version} is unreadable.`,
      why: result.reason,
      next: "Fix the instruction file in the workflow directory.",
    });
  }
  return result.value;
}

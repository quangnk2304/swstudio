import type { Command } from "commander";
import { generateDesign, type DesignProgress, type DesignResult } from "../../application/index.js";
import type { CliRun } from "../program.js";

function progress(run: CliRun) {
  return (e: DesignProgress) => {
    if (e.kind === "server-starting") run.io.out(`Starting the local model (${e.model})…\n`);
    else if (e.kind === "server-ready") run.io.out(`Model ready in ${e.seconds}s.\n`);
    else if (e.kind === "frame-start") run.io.out(`[${e.index}/${e.total}] ${e.frame}… `);
    else if (e.kind === "frame-done") run.io.out(`${e.seconds}s${e.tokens ? `, ${e.tokens} tokens` : ""}\n`);
    else if (e.kind === "rendering") run.io.out(`Rendering and checking ${e.frames} frames…\n`);
    else run.io.out("Model stopped.\n");
  };
}

function summary(r: DesignResult): string {
  const drawn = r.frames.filter((f) => f.drawn);
  const lines = [`\n${drawn.length}/${r.frames.length} frames drawn. Gallery: ${r.gallery}`];
  const missing = r.frames.filter((f) => !f.drawn).map((f) => f.id);
  if (missing.length) lines.push(`Not drawn yet: ${missing.join(", ")}`);
  if (r.renderSkipped) lines.push(`No images or layout check: ${r.renderSkipped}.`);
  else lines.push(`${r.images.length} images in ${r.images[0] ? r.images[0].replace(/\/[^/]+$/, "/") : "screens/"}`);
  const problems = r.frames.filter((f) => f.issues.length || f.unknownClasses.length);
  if (problems.length) {
    lines.push("", "To check:");
    for (const f of problems) {
      for (const i of f.issues) lines.push(`  ⚠ ${f.id}: ${i.detail}`);
      if (f.unknownClasses.length) lines.push(`  ⚠ ${f.id}: classes not in the kit: ${f.unknownClasses.join(", ")}`);
    }
    lines.push("", "Fix one with `swstudio design revise <frame> --fix-issues`.");
  } else if (!r.renderSkipped && drawn.length) lines.push("Layout check: no problems found.");
  lines.push(`Design reference: ${r.reference}`);
  return `${lines.join("\n")}\n`;
}

export function registerDesign(program: Command, run: CliRun): void {
  const design = program.command("design").description("Draw the screens with the local model (design provider local-model)");
  design
    .command("generate")
    .argument("[frames...]", "frames (<screen>-<state>) or screens to draw; default: all in screens.yaml")
    .option("--assemble-only", "do not run the model: only rebuild the gallery, images and layout check (after a token or theme change)")
    .option("--json", "print the result as JSON")
    .description("Draw frames with the local model, then rebuild the gallery, images, layout check and design-reference.yaml")
    .action(async (frames: string[], o: { assembleOnly?: boolean; json?: boolean }) => {
      const r = await generateDesign(run.io, { frames, assembleOnly: o.assembleOnly, onProgress: o.json ? undefined : progress(run) });
      run.io.out(o.json ? `${JSON.stringify(r, null, 2)}\n` : summary(r));
    });
  design
    .command("revise")
    .argument("<frame>", "the frame to redraw, e.g. explore-default")
    .argument("[note]", "what to change, in your words")
    .option("--fix-issues", "also fix the layout problems the last check found in this frame")
    .option("--json", "print the result as JSON")
    .description("Redraw one frame with the local model from a note and/or the layout check")
    .action(async (frame: string, note: string | undefined, o: { fixIssues?: boolean; json?: boolean }) => {
      const r = await generateDesign(run.io, { revise: { frame, note, fixIssues: o.fixIssues }, onProgress: o.json ? undefined : progress(run) });
      run.io.out(o.json ? `${JSON.stringify(r, null, 2)}\n` : summary(r));
    });
}

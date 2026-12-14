import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { LocalModel } from "../core/config/index.js";
import { StudioError } from "../core/errors/index.js";
import { writeFileAtomic } from "../core/fs/atomic-write.js";
import { parseYamlText, toYaml } from "../core/fs/yaml.js";
import {
  buildFramePage,
  buildGallery,
  buildScreenPrompt,
  checkExpectations,
  extractFrame,
  framesOf,
  kitClasses,
  layoutCheckScript,
  MOCKUP_DIR,
  parseKitManifest,
  parseScreensSpec,
  readLayoutReport,
  SCREENS_FILE,
  tokensToCss,
  unknownClasses,
  unknownExpectedClasses,
  type Frame,
  type KitManifest,
  type LayoutIssue,
  type ScreensSpec,
} from "../core/mockup/index.js";
import type { AppContext } from "./environment.js";
import { loadProjectMeta } from "../core/project/index.js";
import { resolveWorkflow } from "../core/registry/index.js";
import { loadEnvironment } from "./environment.js";
import { openProject, type OpenProject } from "./open-project.js";

/**
 * `local-model` design provider (D-106): a model on this machine draws every screen and state with the workflow's kit.
 * The studio starts the model server when needed and always stops it; nothing leaves the machine.
 */

export type DesignProgress =
  | { kind: "server-starting"; model: string }
  | { kind: "server-ready"; seconds: number }
  | { kind: "frame-start"; frame: string; index: number; total: number }
  | { kind: "frame-done"; frame: string; seconds: number; tokens: number | null }
  | { kind: "rendering"; frames: number }
  | { kind: "server-stopped" };

export interface DesignInput {
  /** Frames (`<screen>-<state>`) or screens to draw; empty: all. */
  frames?: string[];
  /** Only assemble, render and check what is already drawn. */
  assembleOnly?: boolean;
  /** Revise one frame with a note and/or the layout issues found last time. */
  revise?: { frame: string; note?: string; fixIssues?: boolean };
  onProgress?: (event: DesignProgress) => void;
}

export interface FrameResult {
  id: string;
  drawn: boolean;
  /** Drawn in this run. */
  generated: boolean;
  seconds: number | null;
  tokens: number | null;
  /** Classes not in the kit. */
  unknownClasses: string[];
  issues: LayoutIssue[];
}

export interface DesignResult {
  frames: FrameResult[];
  /** Project-relative paths. */
  gallery: string;
  images: string[];
  reference: string;
  /** Why no image or layout check was produced (no browser), or null. */
  renderSkipped: string | null;
  server: "started" | "url" | "not-needed";
  /** CSS variables taken from tokens.json, e.g. `--tint ← color.primary`. */
  tokensUsed: string[];
}

interface DesignContext {
  project: OpenProject;
  /** Where this line's design is written: the product's design folder, or a change's delta (D-109). */
  designDir: string;
  /** For a change: the product's design folder, whose frames are the starting point of changed screens. */
  baseDir: string | null;
  /** `id@version/design-kits/<kit>` of the kit used. */
  kitRef: string;
  spec: ScreensSpec;
  frames: Frame[];
  kit: KitManifest;
  kitDir: string;
  kitCss: string;
  guide: string;
  sprite: string;
  tokenCss: string;
  tokensUsed: string[];
  themeCss: string;
  fragmentsDir: string;
}

const rel = (root: string, file: string) => path.relative(root, file).split(path.sep).join("/");

function loadDesign(ctx: AppContext): DesignContext {
  const project = openProject(ctx);
  const provider = project.meta.design_provider ?? project.config.designProvider;
  if (provider !== "local-model") {
    throw new StudioError("InputInvalid", {
      what: `This project's design provider is ${provider ? `"${provider}"` : "not chosen"}, not "local-model".`,
      why: "`swstudio design` drives the local model; other providers draw elsewhere.",
      next: "Run `swstudio config set design-provider local-model --project` if the Human chose it.",
    });
  }
  // The product's workflow holds the kits and names the design folder; a change draws into its delta folder.
  const product = project.change ? resolveWorkflow(loadEnvironment(ctx).registry, loadProjectMeta(project.root).workflow) : project.workflow;
  const tokensRel = product.spec_files?.tokens;
  if (!tokensRel) {
    throw new StudioError("WorkflowInvalid", {
      what: `Workflow ${product.id}@${product.version} declares no design tokens file.`,
      why: "The design folder is the folder of `spec_files.tokens`.",
      next: "Use a workflow that declares `spec_files.tokens`.",
    });
  }
  const productDir = path.join(project.root, path.dirname(tokensRel));
  if (project.change && !project.workflow.design_delta) {
    throw new StudioError("WorkflowInvalid", {
      what: `Workflow ${project.workflow.id}@${project.workflow.version} declares no design delta folder.`,
      why: "A change draws its new and changed screens into `design_delta`.",
      next: "Use a change workflow that declares `design_delta`, or run `swstudio --product design …`.",
    });
  }
  const designDir = project.change ? path.join(project.root, project.workflow.design_delta!) : productDir;
  const baseDir = project.change ? productDir : null;
  const specFile = path.join(designDir, SCREENS_FILE);
  if (!existsSync(specFile)) {
    throw new StudioError("ArtifactMissing", {
      what: `${rel(project.root, specFile)} does not exist.`,
      why: baseDir
        ? "A change lists its new and changed screens there, in the format of the product's screens.yaml."
        : "The local model draws the screens and states listed there (written at the design-system stage).",
      next: baseDir ? "Write it as the design-delta stage's rules describe, then run this again." : "Write it as the design-system stage's rules describe, then run this again.",
    });
  }
  const parsedYaml = parseYamlText(readFileSync(specFile, "utf8"));
  const parsed = parsedYaml.ok ? parseScreensSpec(parsedYaml.value) : parsedYaml;
  if (!parsed.ok) {
    throw new StudioError("ArtifactInvalid", { what: `${rel(project.root, specFile)} is invalid.`, why: parsed.reason, next: "Fix the file and run this again." });
  }
  const spec = parsed.value;
  const kitDir = path.join(product.dir, "design-kits", spec.kit);
  const kitFile = path.join(kitDir, "kit.json");
  if (!existsSync(kitFile)) {
    throw new StudioError("InputInvalid", {
      what: `Kit "${spec.kit}" does not exist in workflow ${product.id}@${product.version}.`,
      why: "Kits live in the workflow's design-kits/<kit>/kit.json.",
      next: "Set `kit:` in screens.yaml to an available kit.",
    });
  }
  let kitJson: unknown;
  try {
    kitJson = JSON.parse(readFileSync(kitFile, "utf8"));
  } catch (error) {
    kitJson = { error: String(error) };
  }
  const kitParsed = parseKitManifest(kitJson);
  if (!kitParsed.ok) throw new StudioError("WorkflowInvalid", { what: `Kit ${kitFile} is invalid.`, why: kitParsed.reason, next: "Fix the kit in the workflow." });
  const kit = kitParsed.value;
  const read = (f: string | undefined) => (f ? readFileSync(path.join(kitDir, f), "utf8") : "");
  // A change may carry its own tokens or theme; otherwise the product's apply.
  const own = (name: string) => (existsSync(path.join(designDir, name)) ? path.join(designDir, name) : path.join(productDir, name));
  const tokensFile = own(path.basename(tokensRel));
  let tokens: unknown = {};
  if (existsSync(tokensFile)) {
    try {
      tokens = JSON.parse(readFileSync(tokensFile, "utf8"));
    } catch {
      throw new StudioError("ArtifactInvalid", { what: `${rel(project.root, tokensFile)} is not valid JSON.`, why: "Colours, fonts and radii of the mockups come from it.", next: "Fix the file and run this again." });
    }
  }
  const { css: tokenCss, used } = tokensToCss(kit, tokens);
  const themeFile = own(path.join("kit", "theme.css"));
  const kitCss = read(kit.stylesheet);
  const themeCss = existsSync(themeFile) ? readFileSync(themeFile, "utf8") : "";
  const wrong = unknownExpectedClasses(spec, kitClasses(kitCss + themeCss));
  if (wrong.length) {
    throw new StudioError("ArtifactInvalid", {
      what: `${rel(project.root, specFile)} expects components the kit does not have: ${wrong.join(", ")}.`,
      why: `\`expects.contains\` names classes of the "${spec.kit}" kit.`,
      next: `Use class names from the kit guide (design-kits/${spec.kit}/${kit.guide} in the workflow).`,
    });
  }
  return {
    project,
    designDir,
    baseDir,
    kitRef: `${product.id}@${product.version}/design-kits/${spec.kit}`,
    spec,
    frames: framesOf(spec),
    kit,
    kitDir,
    kitCss,
    guide: read(kit.guide),
    sprite: read(kit.sprite),
    tokenCss,
    tokensUsed: Object.entries(used).map(([v, t]) => `${v} ← ${t}`),
    themeCss,
    fragmentsDir: path.join(designDir, MOCKUP_DIR, "fragments"),
  };
}

function assertNotApproved(d: DesignContext): void {
  // Any file of this design folder under an approved gate locks it (the product's design-approval, a change's design gate).
  const dir = `${rel(d.project.root, d.designDir)}/`;
  const gate = Object.entries(d.project.state.gate_hashes ?? {}).find(([, files]) => Object.keys(files).some((f) => f.startsWith(dir)));
  if (gate) {
    throw new StudioError("TransitionInvalid", {
      what: `The design was approved at gate "${gate[0]}"; its files are locked.`,
      why: "Redrawing would change approved files behind the gate.",
      next: d.baseDir ? "Reopen the change's design stage (`swstudio reopen design-delta`)." : "Reopen the design stage (`swstudio reopen design`), or change the product through `swstudio change new`.",
    });
  }
}

function selectFrames(d: DesignContext, wanted: string[]): Frame[] {
  if (!wanted.length) return d.frames;
  const out: Frame[] = [];
  for (const w of wanted) {
    const hit = d.frames.filter((f) => f.id === w || f.screen === w);
    if (!hit.length) {
      throw new StudioError("InputInvalid", {
        what: `Unknown frame or screen "${w}".`,
        why: `Frames are <screen>-<state> from screens.yaml: ${d.frames.map((f) => f.id).join(", ")}.`,
        next: "Pass a frame or screen id from that list.",
      });
    }
    out.push(...hit.filter((f) => !out.includes(f)));
  }
  return out;
}

const fragmentPath = (d: DesignContext, id: string) => path.join(d.fragmentsDir, `${id}.html`);
const readFragment = (d: DesignContext, id: string) => (existsSync(fragmentPath(d, id)) ? readFileSync(fragmentPath(d, id), "utf8") : null);
const reportPath = (d: DesignContext) => path.join(d.designDir, MOCKUP_DIR, "layout-report.json");

function lastIssues(d: DesignContext, frame: string): string[] {
  try {
    const report = JSON.parse(readFileSync(reportPath(d), "utf8")) as { issues?: LayoutIssue[] };
    return (report.issues ?? []).filter((i) => i.frame === frame).map((i) => i.detail);
  } catch {
    return [];
  }
}

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const port = (srv.address() as { port: number }).port;
      srv.close(() => resolve(port));
    });
  });
}

const failed = (what: string, why: string, next: string) => new StudioError("LocalModelFailed", { what, why, next });

async function reachable(url: string, timeoutMs: number): Promise<boolean> {
  try {
    const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(timeoutMs) });
    if (r.ok) return true;
    const m = await fetch(`${url}/v1/models`, { signal: AbortSignal.timeout(timeoutMs) });
    return m.ok;
  } catch {
    return false;
  }
}

/** Uses `url` when configured, else starts `server` with `model` on a free local port, and always stops it afterwards. */
async function withModel<T>(lm: LocalModel, onProgress: DesignInput["onProgress"], fn: (url: string) => Promise<T>): Promise<{ value: T; started: boolean }> {
  if (lm.url) {
    const url = lm.url.replace(/\/+$/, "");
    if (!(await reachable(url, 5000))) throw failed(`No model server answers at ${url}.`, "local_model.url points to a server that is not running.", "Start it, or remove local-model.url so the studio starts its own.");
    return { value: await fn(url), started: false };
  }
  const missing = (["server", "model"] as const).filter((k) => !lm[k]);
  if (missing.length) {
    throw new StudioError("ConfigInvalid", {
      what: `The local model is not configured (${missing.map((k) => `local-model.${k}`).join(", ")} missing).`,
      why: "The studio needs the llama.cpp server binary and the model file to start the model.",
      next: "Run `swstudio config set local-model.server /path/to/llama-server` and `swstudio config set local-model.model /path/to/model.gguf`.",
    });
  }
  for (const k of ["server", "model"] as const) {
    if (!existsSync(lm[k]!)) {
      throw new StudioError("ConfigInvalid", {
        what: `local-model.${k} ${lm[k]} does not exist.`,
        why: "The file may be on a drive that is not connected.",
        next: "Connect the drive, or set the right path with `swstudio config set local-model." + k + " <path>`.",
      });
    }
  }
  onProgress?.({ kind: "server-starting", model: path.basename(lm.model!) });
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const started = Date.now();
  const tail: string[] = [];
  let exited: number | null = null;
  const child: ChildProcess = spawn(lm.server!, ["-m", lm.model!, "-c", String(lm.context), "-ngl", "99", "-fa", "on", "--jinja", "--host", "127.0.0.1", "--port", String(port)], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  const keep = (b: Buffer) => {
    tail.push(...b.toString().split("\n").filter(Boolean));
    tail.splice(0, Math.max(0, tail.length - 20));
  };
  child.stdout?.on("data", keep);
  child.stderr?.on("data", keep);
  const exitedPromise = new Promise<void>((resolve) => child.once("exit", (code) => ((exited = code ?? -1), resolve())));
  child.once("error", (e) => {
    tail.push(String(e));
    exited = -1;
  });
  const stop = async () => {
    if (exited === null) {
      child.kill("SIGTERM");
      const t = setTimeout(() => child.kill("SIGKILL"), 10_000);
      await exitedPromise;
      clearTimeout(t);
    }
    onProgress?.({ kind: "server-stopped" });
  };
  // A stopped job (web Stop, Ctrl-C) must not leave the model server running.
  const onSignal = (signal: NodeJS.Signals) => {
    child.kill("SIGTERM");
    process.exit(signal === "SIGINT" ? 130 : 143);
  };
  process.once("SIGTERM", onSignal);
  process.once("SIGINT", onSignal);
  try {
    const deadline = Date.now() + 5 * 60_000;
    while (!(await reachable(url, 2000))) {
      if (exited !== null) throw failed("The local model server stopped while starting.", tail.slice(-5).join(" | ") || "no output", "Check the paths, and that the model fits in memory (close large apps).");
      if (Date.now() > deadline) throw failed("The local model server did not start within 5 minutes.", tail.slice(-3).join(" | ") || "no output", "Check the server and model paths.");
      await new Promise((r) => setTimeout(r, 1000));
    }
    onProgress?.({ kind: "server-ready", seconds: Math.round((Date.now() - started) / 1000) });
    return { value: await fn(url), started: true };
  } finally {
    process.off("SIGTERM", onSignal);
    process.off("SIGINT", onSignal);
    await stop();
  }
}

async function chat(url: string, system: string, user: string): Promise<{ text: string; tokens: number | null }> {
  let r: Response;
  try {
    r = await fetch(`${url}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        max_tokens: 8000,
        temperature: 0.6,
        top_p: 0.8,
        chat_template_kwargs: { enable_thinking: false },
      }),
      signal: AbortSignal.timeout(15 * 60_000),
    });
  } catch (error) {
    throw failed("The local model did not answer.", error instanceof Error ? error.message : String(error), "Run it again; if it repeats, check the server.");
  }
  if (!r.ok) throw failed(`The local model answered HTTP ${r.status}.`, (await r.text()).slice(0, 300), "Check the server log and the context size.");
  const body = (await r.json()) as { choices?: { message?: { content?: string } }[]; usage?: { completion_tokens?: number }; timings?: { predicted_n?: number } };
  return { text: body.choices?.[0]?.message?.content ?? "", tokens: body.timings?.predicted_n ?? body.usage?.completion_tokens ?? null };
}

const BROWSERS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
];

function findBrowser(lm: LocalModel): string | null {
  if (lm.browser) return existsSync(lm.browser) ? lm.browser : null;
  return BROWSERS.find((b) => existsSync(b)) ?? null;
}

function headless(browser: string, profile: string, args: string[]): string {
  return execFileSync(browser, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${profile}`, "--allow-file-access-from-files", ...args], {
    encoding: "utf8",
    timeout: 60_000,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });
}

function assemble(d: DesignContext, script?: string): string {
  return buildGallery({
    title: d.project.change ? `${d.project.meta.project.name} — change: ${d.project.change.change.title}` : `${d.project.meta.project.name} — screens`,
    subtitle: `${d.kit.name} kit · drawn by a local model · ${new Date().toISOString().slice(0, 10)}`,
    kit: d.kit,
    kitCss: d.kitCss,
    tokenCss: d.tokenCss,
    themeCss: d.themeCss,
    sprite: d.sprite,
    frames: d.frames.map((frame) => ({ frame, html: readFragment(d, frame.id) })),
    flows: d.spec.flows,
    screenNames: Object.fromEntries(d.spec.screens.map((s) => [s.id, s.name])),
    script,
  });
}

/** `swstudio design generate` / `revise`: draws frames with the local model, then assembles, renders and checks all frames. */
export async function generateDesign(ctx: AppContext, input: DesignInput = {}): Promise<DesignResult> {
  const d = loadDesign(ctx);
  assertNotApproved(d);
  const lm = d.project.config.localModel;
  const known = kitClasses(d.kitCss + d.themeCss);
  const lang = d.project.meta.language ?? d.project.config.language;
  const language = lang === "vi" ? "Vietnamese" : "English";
  const todo = input.assembleOnly ? [] : input.revise ? selectFrames(d, [input.revise.frame]) : selectFrames(d, input.frames ?? []);
  if (input.revise && (todo.length !== 1 || !readFragment(d, todo[0]!.id))) {
    throw new StudioError("InputInvalid", {
      what: `"${input.revise.frame}" is not one drawn frame.`,
      why: "Revise works on one frame that already exists.",
      next: "Pass a frame id like explore-default; draw it first with `swstudio design generate`.",
    });
  }
  const stats = new Map<string, { seconds: number; tokens: number | null }>();
  mkdirSync(d.fragmentsDir, { recursive: true });
  let server: DesignResult["server"] = "not-needed";
  if (todo.length) {
    // Primary states first, so the other states of a screen can keep their layout.
    const ordered = [...todo].sort((a, b) => Number(b.primary) - Number(a.primary));
    const run = await withModel(lm, input.onProgress, async (url) => {
      for (const [i, frame] of ordered.entries()) {
        input.onProgress?.({ kind: "frame-start", frame: frame.id, index: i + 1, total: ordered.length });
        const t0 = Date.now();
        const primary = d.frames.find((f) => f.screen === frame.screen && f.primary)!;
        const refHtml = !frame.primary ? readFragment(d, primary.id) : null;
        const revise = input.revise
          ? { html: readFragment(d, frame.id)!, note: input.revise.note, issues: input.revise.fixIssues ? lastIssues(d, frame.id) : undefined }
          : undefined;
        // A changed screen of a change starts from the product's frame (D-109).
        const baseFile = d.baseDir && !revise ? path.join(d.baseDir, MOCKUP_DIR, "fragments", `${frame.id}.html`) : null;
        const base = baseFile && existsSync(baseFile) ? readFileSync(baseFile, "utf8") : undefined;
        const prompt = buildScreenPrompt({ guide: d.guide, spec: d.spec, frame, language, reference: refHtml && !revise ? { id: primary.id, html: refHtml } : undefined, revise, base });
        const reply = await chat(url, prompt.system, prompt.user);
        const html = extractFrame(reply.text, d.kit.frame.class);
        if (!html) throw failed(`The model's answer for ${frame.id} has no frame element.`, reply.text.slice(0, 200), "Run it again for this frame.");
        writeFileAtomic(fragmentPath(d, frame.id), html + "\n");
        const s = { seconds: Math.round((Date.now() - t0) / 1000), tokens: reply.tokens };
        stats.set(frame.id, s);
        input.onProgress?.({ kind: "frame-done", frame: frame.id, ...s });
      }
    });
    server = run.started ? "started" : "url";
  }

  const mockupDir = path.join(d.designDir, MOCKUP_DIR);
  const galleryFile = path.join(mockupDir, "gallery.html");
  writeFileAtomic(galleryFile, assemble(d));

  const screensDir = path.join(d.designDir, "screens");
  const images: string[] = [];
  let issues: LayoutIssue[] = [];
  let renderSkipped: string | null = null;
  const browser = findBrowser(lm);
  const drawn = d.frames.filter((f) => readFragment(d, f.id));
  if (!browser) renderSkipped = lm.browser ? `local-model.browser ${lm.browser} does not exist` : "no Chromium-based browser found (set local-model.browser)";
  else if (drawn.length) {
    input.onProgress?.({ kind: "rendering", frames: drawn.length });
    mkdirSync(screensDir, { recursive: true });
    const work = mkdtempSync(path.join(tmpdir(), "swstudio-design-"));
    try {
      const profile = path.join(work, "profile");
      for (const f of drawn) {
        const page = path.join(work, `${f.id}.html`);
        writeFileSync(page, buildFramePage({ kit: d.kit, kitCss: d.kitCss, tokenCss: d.tokenCss, themeCss: d.themeCss, sprite: d.sprite, html: readFragment(d, f.id)! }));
        const png = path.join(screensDir, `${f.id}.png`);
        headless(browser, profile, [`--window-size=${d.kit.frame.width},${d.kit.frame.height}`, `--screenshot=${png}`, pathToFileURL(page).href]);
        if (existsSync(png)) images.push(rel(d.project.root, png));
      }
      const check = path.join(work, "check.html");
      writeFileSync(check, assemble(d, layoutCheckScript(d.kit)));
      const report = readLayoutReport(headless(browser, profile, ["--window-size=1600,1200", "--virtual-time-budget=3000", "--dump-dom", pathToFileURL(check).href]));
      if (report) issues = report;
      else renderSkipped = "the layout check did not report back";
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }

  // Expectations of screens.yaml are checked on the HTML, with or without a browser (D-108).
  issues = [
    ...d.frames.flatMap((f) => {
      const html = readFragment(d, f.id);
      return html ? checkExpectations(html, f, d.kit).map((detail) => ({ frame: f.id, kind: "brief" as const, detail })) : [];
    }),
    ...issues,
  ];
  const frames: FrameResult[] = d.frames.map((f) => {
    const html = readFragment(d, f.id);
    const s = stats.get(f.id);
    return {
      id: f.id,
      drawn: !!html,
      generated: !!s,
      seconds: s?.seconds ?? null,
      tokens: s?.tokens ?? null,
      unknownClasses: html ? unknownClasses(html, known) : [],
      issues: issues.filter((i) => i.frame === f.id),
    };
  });
  writeFileAtomic(reportPath(d), JSON.stringify({ checked_at: new Date().toISOString(), rendered: !renderSkipped, issues, unknown_classes: Object.fromEntries(frames.filter((f) => f.unknownClasses.length).map((f) => [f.id, f.unknownClasses])) }, null, 2) + "\n");

  const referenceFile = path.join(d.designDir, "design-reference.yaml");
  const version = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  writeFileAtomic(
    referenceFile,
    toYaml({
      schema_version: 1,
      provider: { id: "local-model", integration: "api" },
      source: { external_id: rel(d.project.root, galleryFile), version },
      screens: d.spec.screens.map((s) => ({
        id: s.id,
        flow: s.flow ?? null,
        states: s.states.map((x) => (typeof x === "string" ? x : x.id)),
        images: d.frames.filter((f) => f.screen === s.id && images.includes(rel(d.project.root, path.join(screensDir, `${f.id}.png`)))).map((f) => `screens/${f.id}.png`),
      })),
      approved: { version: null },
      provider_metadata: { kit: d.kitRef, ...(d.baseDir ? { delta_of: rel(d.project.root, d.baseDir) } : {}), model: lm.model ? path.basename(lm.model) : lm.url, fragments: rel(d.project.root, d.fragmentsDir) },
    }),
  );

  return {
    frames,
    gallery: rel(d.project.root, galleryFile),
    images,
    reference: rel(d.project.root, referenceFile),
    renderSkipped,
    server,
    tokensUsed: d.tokensUsed,
  };
}

import { z } from "zod";
import { flattenTokens } from "../checks/index.js";
import { formatIssues, type ParseResult } from "../fs/yaml.js";
import { IdSchema } from "../project/index.js";

/**
 * Screen mockups drawn from a kit (D-106): a kit is a stylesheet plus a guide of snippets; a model writes one frame
 * (one screen in one state) at a time using only the kit's classes, and the studio assembles, renders and measures them.
 * Pure: no I/O, no knowledge of any platform. Kits live in workflows, screen lists in projects.
 */

export const SCREENS_FILE = "screens.yaml";
export const MOCKUP_DIR = "mockup";

/**
 * What a frame must contain (D-108), checked on the drawn HTML: a dark frame, kit classes (a sheet, a tab bar) and
 * copy. A screen's expectations apply to all its states; a state adds its own.
 */
export const ExpectsSchema = z.strictObject({
  dark: z.boolean().optional(),
  contains: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).optional(),
  text: z.array(z.string().min(1)).optional(),
});
export type Expects = z.infer<typeof ExpectsSchema>;

const StateSchema = z.union([IdSchema, z.strictObject({ id: IdSchema, brief: z.string().min(1).optional(), expects: ExpectsSchema.optional() })]);

export const ScreensSpecSchema = z.strictObject({
  schema_version: z.literal(1),
  /** Kit directory name inside the workflow's `design-kits/`. */
  kit: IdSchema,
  /** One paragraph about the product: who uses it and what for. */
  product: z.string().min(1),
  /** Shared navigation, conventions or copy rules every frame follows. */
  notes: z.string().min(1).optional(),
  screens: z
    .array(
      z.strictObject({
        id: IdSchema,
        name: z.string().min(1),
        flow: IdSchema.optional(),
        brief: z.string().min(1),
        expects: ExpectsSchema.optional(),
        states: z.array(StateSchema).min(1),
      }),
    )
    .min(1),
  flows: z.array(z.strictObject({ from: IdSchema, to: IdSchema, action: z.string().min(1) })).optional(),
});
export type ScreensSpec = z.infer<typeof ScreensSpecSchema>;

export interface Frame {
  /** `<screen>-<state>`: the fragment and image name. */
  id: string;
  screen: string;
  screenName: string;
  state: string;
  /** Screen brief, then the state's own brief. */
  brief: string;
  /** The screen's first state, drawn first and shown to the model as the layout to keep. */
  primary: boolean;
  /** The screen's and the state's expectations, merged. */
  expects: Expects;
}

export function parseScreensSpec(value: unknown): ParseResult<ScreensSpec> {
  const parsed = ScreensSpecSchema.safeParse(value);
  if (!parsed.success) return { ok: false, reason: formatIssues(parsed.error) };
  const spec = parsed.data;
  const ids = spec.screens.map((s) => s.id);
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) return { ok: false, reason: `screen "${dup}" is listed twice` };
  for (const s of spec.screens) {
    const states = s.states.map((x) => (typeof x === "string" ? x : x.id));
    const d = states.find((id, i) => states.indexOf(id) !== i);
    if (d) return { ok: false, reason: `screen "${s.id}" lists state "${d}" twice` };
  }
  for (const f of spec.flows ?? []) {
    for (const end of [f.from, f.to]) if (!ids.includes(end)) return { ok: false, reason: `flow "${f.from} → ${f.to}" names unknown screen "${end}"` };
  }
  return { ok: true, value: spec };
}

export function framesOf(spec: ScreensSpec): Frame[] {
  return spec.screens.flatMap((s) =>
    s.states.map((x, i) => {
      const state = typeof x === "string" ? { id: x, brief: undefined, expects: undefined } : x;
      const a = s.expects ?? {}, b = state.expects ?? {};
      const expects: Expects = {
        ...(b.dark ?? a.dark) !== undefined ? { dark: b.dark ?? a.dark } : {},
        ...(a.contains || b.contains ? { contains: [...new Set([...(a.contains ?? []), ...(b.contains ?? [])])] } : {}),
        ...(a.text || b.text ? { text: [...new Set([...(a.text ?? []), ...(b.text ?? [])])] } : {}),
      };
      return {
        id: `${s.id}-${state.id}`,
        screen: s.id,
        screenName: s.name,
        state: state.id,
        brief: state.brief ? `${s.brief}\nThis state (${state.id}): ${state.brief}` : `${s.brief}\nThis state: ${state.id}.`,
        primary: i === 0,
        expects,
      };
    }),
  );
}

export const KitManifestSchema = z.strictObject({
  schema_version: z.literal(1),
  name: z.string().min(1),
  description: z.string().min(1),
  stylesheet: z.string().min(1),
  guide: z.string().min(1),
  sprite: z.string().min(1).optional(),
  frame: z.strictObject({
    /** The class of the root element of every frame. */
    class: z.string().regex(/^[a-z][a-z0-9-]*$/),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    /** Extra class on the root for dark mode. */
    dark_class: z.string().regex(/^[a-z][a-z0-9-]*$/).optional(),
  }),
  /** Empty placeholders the model writes and the studio fills (e.g. a status bar). */
  macros: z.array(z.strictObject({ pattern: z.string().min(1), html: z.string() })).default([]),
  /** CSS variable → design token paths tried in order (light theme, then `dark_tokens` under the dark class). */
  tokens: z.record(z.string().regex(/^--[a-z0-9-]+$/), z.array(z.string().min(1)).min(1)).default({}),
  dark_tokens: z.record(z.string().regex(/^--[a-z0-9-]+$/), z.array(z.string().min(1)).min(1)).default({}),
  /** Selectors the layout check uses. */
  layout: z
    .strictObject({
      /** Fixed bars (status bar, tab bar, home indicator…): content must not sit under them. */
      bars: z.array(z.string().min(1)).default([]),
      /** Containers whose content must fit without clipping (sheets, action bars). */
      must_fit: z.array(z.string().min(1)).default([]),
      /** Layers that cover the screen on purpose (dimmed sheets, alerts): their content is not an overlap. */
      overlays: z.array(z.string().min(1)).default([]),
    })
    .default({ bars: [], must_fit: [], overlays: [] }),
});
export type KitManifest = z.infer<typeof KitManifestSchema>;

export function parseKitManifest(value: unknown): ParseResult<KitManifest> {
  const parsed = KitManifestSchema.safeParse(value);
  if (!parsed.success) return { ok: false, reason: formatIssues(parsed.error) };
  for (const m of parsed.data.macros) {
    try {
      new RegExp(m.pattern);
    } catch {
      return { ok: false, reason: `macro pattern ${JSON.stringify(m.pattern)} is not a valid regular expression` };
    }
  }
  return { ok: true, value: parsed.data };
}

function cssValue(type: string | null, value: unknown): string | null {
  if (typeof value === "number") return type === "dimension" ? `${value}px` : String(value);
  if (typeof value === "string") return /[;{}<>]/.test(value) ? null : value;
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
    return value.map((v) => (/^[\w-]+$/.test(v) ? v : `"${v.replace(/"/g, "")}"`)).join(", ");
  }
  if (value && typeof value === "object" && "value" in value && "unit" in value) {
    const o = value as { value: unknown; unit: unknown };
    if (typeof o.value === "number" && typeof o.unit === "string" && /^[a-z%]+$/.test(o.unit)) return `${o.value}${o.unit}`;
  }
  return null;
}

/** CSS custom properties from the project's DTCG tokens, through the kit's mapping. Unmapped variables keep the kit defaults. */
export function tokensToCss(kit: KitManifest, tokens: unknown): { css: string; used: Record<string, string> } {
  const flat = flattenTokens(tokens);
  const used: Record<string, string> = {};
  const block = (map: Record<string, string[]>, prefix: string) => {
    const lines: string[] = [];
    for (const [variable, paths] of Object.entries(map)) {
      for (const p of paths) {
        const t = flat.get(p);
        const v = t ? cssValue(t.type, t.value) : null;
        if (v !== null) {
          lines.push(`${variable}:${v}`);
          used[`${prefix}${variable}`] = p;
          break;
        }
      }
    }
    return lines.join(";");
  };
  const light = block(kit.tokens, "");
  const dark = block(kit.dark_tokens, "dark:");
  const css = [light ? `:root{${light}}` : "", dark && kit.frame.dark_class ? `.${kit.frame.dark_class}{${dark}}` : ""].filter(Boolean).join("\n");
  return { css, used };
}

/** Classes the stylesheet defines (any selector mentioning `.name`). */
export function kitClasses(css: string): Set<string> {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return new Set([...withoutComments.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]!));
}

/**
 * Takes the frame element out of a model reply and removes what must never run or load: scripts, styles, links,
 * frames, event handlers and javascript: URLs. Returns null when the reply has no frame.
 */
export function extractFrame(reply: string, frameClass: string): string | null {
  const start = reply.search(new RegExp(`<div\\s+class="${frameClass}(?:[\\s"])`));
  const end = reply.lastIndexOf("</div>");
  if (start < 0 || end < start) return null;
  return reply
    .slice(start, end + 6)
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<(?:script|style|link|iframe|object|embed|meta|base)\b[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src|xlink:href)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1=$2#$2')
    .replace(/url\(\s*(['"]?)(?:https?:)?\/\/[^)]*\)/gi, "none");
}

/** Classes a fragment uses that the kit does not define (a sign the model invented styling). */
export function unknownClasses(fragment: string, known: Set<string>): string[] {
  const used = new Set([...fragment.matchAll(/\sclass="([^"]*)"/g)].flatMap((m) => m[1]!.split(/\s+/).filter(Boolean)));
  return [...used].filter((c) => !known.has(c)).sort();
}

export function applyMacros(fragment: string, kit: KitManifest): string {
  return kit.macros.reduce((html, m) => html.replace(new RegExp(m.pattern, "g"), () => m.html), fragment);
}

/** Expectations naming classes the kit does not define (a mistake in screens.yaml). */
export function unknownExpectedClasses(spec: ScreensSpec, known: Set<string>): string[] {
  return [...new Set(framesOf(spec).flatMap((f) => f.expects.contains ?? []))].filter((c) => !known.has(c)).sort();
}

const visibleText = (html: string) =>
  html
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .toLowerCase();

/** What the drawn frame misses of its expectations, as sentences the model can act on. */
export function checkExpectations(fragment: string, frame: Frame, kit: KitManifest): string[] {
  const out: string[] = [];
  const root = /^<div\s+class="([^"]*)"/.exec(fragment.trim())?.[1]?.split(/\s+/) ?? [];
  const dark = kit.frame.dark_class;
  if (dark && frame.expects.dark === true && !root.includes(dark)) out.push(`must be in dark mode: the root element needs class "${dark}"`);
  if (dark && frame.expects.dark === false && root.includes(dark)) out.push(`must be in light mode: remove class "${dark}" from the root element`);
  const used = new Set([...fragment.matchAll(/\sclass="([^"]*)"/g)].flatMap((m) => m[1]!.split(/\s+/)));
  for (const c of frame.expects.contains ?? []) if (!used.has(c)) out.push(`must contain the kit component "${c}" (see the kit guide)`);
  const text = visibleText(fragment);
  for (const t of frame.expects.text ?? []) if (!text.includes(t.toLowerCase().replace(/\s+/g, " "))) out.push(`must show the text "${t}"`);
  return out;
}

export interface ScreenPromptInput {
  guide: string;
  spec: ScreensSpec;
  frame: Frame;
  language: string;
  /** Another state of the same screen: keep its layout. */
  reference?: { id: string; html: string };
  /** For a change: the product's current version of this frame, to start from. */
  base?: string;
  /** For a revision: the current frame and what to change. */
  revise?: { html: string; note?: string; issues?: string[] };
}

export function buildScreenPrompt(input: ScreenPromptInput): { system: string; user: string } {
  const { spec, frame } = input;
  const screens = spec.screens.map((s) => `- ${s.id}: ${s.name}`).join("\n");
  const system = [
    "You are a senior product designer producing a high-fidelity screen mockup with a fixed component kit.",
    `Product: ${spec.product}`,
    `UI copy language: ${input.language}. Write realistic content, never lorem ipsum.`,
    ...(spec.notes ? [`Conventions for every screen:\n${spec.notes}`] : []),
    `Screens of the app:\n${screens}`,
    "",
    input.guide.trim(),
    "",
    "Output ONLY the HTML of one frame element, no explanation, no markdown fences.",
  ].join("\n");
  const parts = [`Frame "${frame.id}" — screen "${frame.screenName}", state "${frame.state}".`, frame.brief];
  const must = [
    ...(frame.expects.dark === true ? ["dark mode (dark class on the root element)"] : []),
    ...(frame.expects.contains ?? []).map((c) => `the kit component "${c}"`),
    ...(frame.expects.text ?? []).map((t) => `the text "${t}"`),
  ];
  if (must.length) parts.push(`This frame must have: ${must.join("; ")}.`);
  if (input.base) {
    parts.push("This screen already exists in the product. Start from its current version below and change only what the brief above asks.", input.base);
  }
  if (input.reference) {
    parts.push(
      `Keep exactly the layout, navigation and content of the frame "${input.reference.id}" below; change only what this state needs.`,
      input.reference.html,
    );
  }
  if (input.revise) {
    parts.push("Revise the current frame below. Keep everything that is not asked to change.", input.revise.html);
    if (input.revise.note) parts.push(`Change requested by the Human: ${input.revise.note}`);
    if (input.revise.issues?.length) parts.push(`Fix these layout problems found by measuring the rendered frame:\n${input.revise.issues.map((i) => `- ${i}`).join("\n")}`);
  }
  return { system, user: parts.join("\n\n") };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface GalleryInput {
  title: string;
  subtitle: string;
  kit: KitManifest;
  kitCss: string;
  tokenCss: string;
  themeCss: string;
  sprite: string;
  frames: { frame: Frame; html: string | null }[];
  flows: ScreensSpec["flows"];
  screenNames: Record<string, string>;
  /** Extra script (the layout check) appended to the page. */
  script?: string;
}

/** One self-contained page: every frame in a grid, then the flows. Opens offline from any folder. */
export function buildGallery(input: GalleryInput): string {
  const w = input.kit.frame.width;
  const page = `body{margin:0;padding:48px;background:#E5E5EA;font-family:-apple-system,system-ui,sans-serif;color:#1c1c1e}
.mk-title{font:700 32px/1.2 -apple-system,system-ui,sans-serif;text-align:center;margin:0}
.mk-sub{color:#6e6e73;text-align:center;margin:6px 0 40px;font-size:15px}
.mk-grid{display:grid;grid-template-columns:repeat(auto-fill,${w}px);gap:56px 40px;justify-content:center}
.mk-cap{font:600 15px -apple-system,system-ui,sans-serif;margin-bottom:6px;color:#1c1c1e}.mk-cap small{display:block;font-weight:400;color:#6e6e73;font-size:12px;margin-top:2px}
.mk-missing{width:${w}px;height:${input.kit.frame.height}px;border:2px dashed #aeaeb2;border-radius:24px;display:flex;align-items:center;justify-content:center;color:#8e8e93}
.mk-flow{margin:64px auto 0;max-width:1400px;background:#fff;border-radius:20px;padding:28px 32px;font-family:-apple-system,system-ui,sans-serif}
.mk-flow h2{font-size:22px;margin:0 0 18px}.mk-edge{display:flex;align-items:center;gap:12px;margin:10px 0;flex-wrap:wrap}
.mk-node{border:1.5px solid #1c1c1e;border-radius:10px;padding:8px 12px;font-weight:600;font-size:14px}.mk-act{color:#6e6e73;font-size:13px}`;
  const frames = input.frames
    .map(({ frame, html }) => `<section data-frame="${esc(frame.id)}"><div class="mk-cap">${esc(frame.screenName)}<small>${esc(frame.id)}</small></div>${html ? applyMacros(html, input.kit) : `<div class="mk-missing">${esc(frame.id)}: not drawn yet</div>`}</section>`)
    .join("\n");
  const flows = input.flows?.length
    ? `<div class="mk-flow"><h2>Flows</h2>${input.flows
        .map((f) => `<div class="mk-edge"><span class="mk-node">${esc(input.screenNames[f.from] ?? f.from)}</span><span class="mk-act">— ${esc(f.action)} →</span><span class="mk-node">${esc(input.screenNames[f.to] ?? f.to)}</span></div>`)
        .join("")}</div>`
    : "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(input.title)}</title>
<style>${input.kitCss}</style><style>${input.tokenCss}</style><style>${input.themeCss}</style><style>${page}</style></head><body>
${input.sprite}
<h1 class="mk-title">${esc(input.title)}</h1><div class="mk-sub">${esc(input.subtitle)}</div>
<div class="mk-grid">
${frames}
</div>
${flows}
${input.script ? `<script>${input.script}</script>` : ""}
</body></html>`;
}

/** A page holding one frame at its exact size, for a screenshot. */
export function buildFramePage(input: Omit<GalleryInput, "frames" | "flows" | "screenNames" | "title" | "subtitle"> & { html: string }): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${input.kitCss}</style><style>${input.tokenCss}</style><style>${input.themeCss}</style>
<style>html,body{margin:0;padding:0;background:transparent}</style></head><body>${input.sprite}${applyMacros(input.html, input.kit)}</body></html>`;
}

export interface LayoutIssue {
  frame: string;
  /** `brief`: the frame misses an expectation of screens.yaml (D-108); the others are measured in the browser. */
  kind: "outside-frame" | "under-bar" | "clipped" | "brief";
  detail: string;
}

/**
 * Runs in the browser on the gallery page: measures every frame and writes the issues as JSON into
 * `body[data-layout-report]`, which a `--dump-dom` run reads back.
 */
export function layoutCheckScript(kit: KitManifest): string {
  const cfg = JSON.stringify({ frame: `.${kit.frame.class}`, ...kit.layout });
  return `(function(){var C=${cfg};var out=[];
function vis(e){var s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0}
function own(e){if(e.closest('svg')&&e.tagName.toLowerCase()!=='svg')return false;var t=e.tagName.toLowerCase();if(t==='button'||t==='svg'||t==='input'||t==='img')return true;for(var n=e.firstChild;n;n=n.nextSibling)if(n.nodeType===3&&n.textContent.trim())return true;return false}
function label(e){return (e.textContent||e.getAttribute('class')||e.tagName).trim().replace(/\\s+/g,' ').slice(0,40)}
function clip(e,r,stop){var a=e.parentElement;var x={l:r.left,t:r.top,r:r.right,b:r.bottom};while(a&&a!==document.body&&a!==stop){var s=getComputedStyle(a);if(s.overflow!=='visible'||s.overflowY!=='visible'){var q=a.getBoundingClientRect();x.l=Math.max(x.l,q.left);x.t=Math.max(x.t,q.top);x.r=Math.min(x.r,q.right);x.b=Math.min(x.b,q.bottom)}a=a.parentElement}return x}
function inside(e,sels){return sels.some(function(s){return e.closest(s)})}
document.querySelectorAll('[data-frame]').forEach(function(sec){var id=sec.getAttribute('data-frame');var f=sec.querySelector(C.frame);if(!f)return;var fr=f.getBoundingClientRect();
var leaves=[].slice.call(f.querySelectorAll('*')).filter(function(e){return own(e)&&vis(e)});
leaves.forEach(function(e){var r=e.getBoundingClientRect();if(r.width<1||r.height<1)return;var x=clip(e,r,f);
if(x.r-x.l<1||x.b-x.t<1)return;
if(x.r>fr.right+2||x.l<fr.left-2||x.b>fr.bottom+2)out.push({frame:id,kind:'outside-frame',detail:'"'+label(e)+'" goes past the screen edge'})});
C.bars.forEach(function(bs){f.querySelectorAll(bs).forEach(function(bar){if(!vis(bar))return;var b=bar.getBoundingClientRect();if(b.height<1)return;
leaves.forEach(function(e){if(bar.contains(e)||e.contains(bar)||inside(e,C.overlays)||inside(e,C.bars))return;var x=clip(e,e.getBoundingClientRect(),null);var w=Math.min(x.r,b.right)-Math.max(x.l,b.left),h=Math.min(x.b,b.bottom)-Math.max(x.t,b.top);
if(w>4&&h>4)out.push({frame:id,kind:'under-bar',detail:'"'+label(e)+'" sits under '+bs})})})});
C.must_fit.forEach(function(ms){f.querySelectorAll(ms).forEach(function(m){if(!vis(m))return;var hidden=m.scrollHeight-m.clientHeight;var r=m.getBoundingClientRect();var below=r.bottom-fr.bottom;
if(hidden>2)out.push({frame:id,kind:'clipped',detail:ms+' hides '+Math.round(hidden)+'px of its content'});else if(below>2)out.push({frame:id,kind:'clipped',detail:ms+' runs '+Math.round(below)+'px below the screen'})})})});
var seen={};out=out.filter(function(i){var k=i.frame+i.kind+i.detail;if(seen[k])return false;seen[k]=1;return true});
document.body.setAttribute('data-layout-report',JSON.stringify(out))})();`;
}

/** Reads the report written by `layoutCheckScript` out of a dumped DOM. */
export function readLayoutReport(dom: string): LayoutIssue[] | null {
  const m = /data-layout-report="([^"]*)"/.exec(dom);
  if (!m) return null;
  const json = m[1]!.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  try {
    const parsed = JSON.parse(json) as unknown;
    return Array.isArray(parsed) ? (parsed as LayoutIssue[]) : null;
  } catch {
    return null;
  }
}

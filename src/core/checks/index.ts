import { z } from "zod";

/**
 * Deterministic project checks (UPGRADE_PLAN P5, D-070). Pure functions over file contents; the application layer
 * reads the files and runs the commands.
 */

/** `docs/spec/commands.yaml`: the only source of test, lint, build, run and package commands (D-064). */
export const CommandsSchema = z.strictObject({
  schema_version: z.literal(1),
  platforms: z.record(
    z.string().min(1),
    // a11y and perf (D-095): commands that write their JSON report to $SWSTUDIO_CHECK_OUT
    // screens (D-096): a command that saves screenshots named like the design images into the folder $SWSTUDIO_CHECK_OUT
    z.strictObject({ test: z.string(), lint: z.string(), build: z.string(), run: z.string(), package: z.string(), a11y: z.string(), perf: z.string(), screens: z.string(), distribute: z.string() }).partial(),
  ),
  /** Performance budgets per platform, from the requirements (D-095): `<metric>: max`, or `<metric>_min: floor`. */
  budgets: z.record(z.string().min(1), z.record(z.string().min(1), z.number())).optional(),
});
export type Commands = z.infer<typeof CommandsSchema>;

type Rgb = [number, number, number];

function parseHex(value: string): Rgb | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value.trim());
  if (!m) return null;
  const hex = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join("") : m[1]!.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

/** A DTCG color `$value`: `#rrggbb`, or `{ colorSpace: "srgb", components: [r, g, b] }` with 0..1 components. */
function colorOf(value: unknown): Rgb | null {
  if (typeof value === "string") return parseHex(value);
  const v = value as { colorSpace?: unknown; components?: unknown; hex?: unknown } | null;
  if (v && typeof v.hex === "string") return parseHex(v.hex);
  if (v && v.colorSpace === "srgb" && Array.isArray(v.components) && v.components.length >= 3) {
    return v.components.slice(0, 3).map((c) => Math.round(Number(c) * 255)) as Rgb;
  }
  return null;
}

/** Every token of `tokens.json` (W3C DTCG) as `path → $value`, with `{a.b}` aliases resolved and `$type` inherited. */
export function flattenTokens(tokens: unknown): Map<string, { type: string | null; value: unknown }> {
  const raw = new Map<string, { type: string | null; value: unknown }>();
  const visit = (node: unknown, at: string[], type: string | null) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return;
    const o = node as Record<string, unknown>;
    const t = typeof o["$type"] === "string" ? (o["$type"] as string) : type;
    if ("$value" in o) raw.set(at.join("."), { type: t, value: o["$value"] });
    for (const [k, v] of Object.entries(o)) if (!k.startsWith("$")) visit(v, [...at, k], t);
  };
  visit(tokens, [], null);
  const resolve = (value: unknown, depth = 0): unknown => {
    const alias = typeof value === "string" ? /^\{([^}]+)\}$/.exec(value) : null;
    if (!alias || depth > 10) return value;
    return resolve(raw.get(alias[1]!)?.value, depth + 1);
  };
  return new Map([...raw].map(([k, v]) => [k, { type: v.type, value: resolve(v.value) }]));
}

const luminance = ([r, g, b]: Rgb) => {
  const lin = (c: number) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export interface ContrastProblem {
  text: string;
  background: string;
  ratio: number;
}

/**
 * WCAG AA (4.5:1) for every role pair the design system names, `…on-<role>` against its sibling `…<role>`
 * (e.g. `color.light.on-surface` on `color.light.surface`).
 */
export function contrastProblems(tokens: unknown): { pairs: number; problems: ContrastProblem[] } {
  const flat = flattenTokens(tokens);
  const problems: ContrastProblem[] = [];
  let pairs = 0;
  for (const [key, token] of flat) {
    const m = /^(.*\.)?on-([^.]+)$/.exec(key);
    if (!m) continue;
    const background = `${m[1] ?? ""}${m[2]}`;
    const fg = colorOf(token.value);
    const bg = colorOf(flat.get(background)?.value);
    if (!fg || !bg) continue;
    pairs++;
    const ratio = Math.round(contrastRatio(fg, bg) * 100) / 100;
    if (ratio < 4.5) problems.push({ text: key, background, ratio });
  }
  return { pairs, problems };
}

/** The colors `tokens.json` defines, as upper-case `#RRGGBB`. */
export function tokenColors(tokens: unknown): Set<string> {
  const hex = (c: Rgb) => `#${c.map((n) => n.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  return new Set([...flattenTokens(tokens).values()].flatMap((t) => {
    const c = colorOf(t.value);
    return c ? [hex(c)] : [];
  }));
}

/**
 * Color literals in source code as `#RRGGBB`: `#rgb`/`#rrggbb`/`#rrggbbaa` (CSS, TS, Swift strings) and
 * `0xAARRGGBB` (Dart `Color(…)`, Kotlin). Alpha is ignored: drift is about the hue the design never named.
 */
export function colorLiterals(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const h = m[1]!;
    found.push(`#${(h.length === 3 ? [...h].map((c) => c + c).join("") : h.slice(0, 6)).toUpperCase()}`);
  }
  for (const m of text.matchAll(/\b0x([0-9a-fA-F]{8})\b/g)) found.push(`#${m[1]!.slice(2).toUpperCase()}`);
  return found;
}

export interface LocaleFile {
  /** Group of files that translate the same strings (e.g. their folder). */
  group: string;
  locale: string;
  file: string;
  keys: string[];
}

/** Keys some locale of a group has and another lacks. */
export function missingTranslations(files: LocaleFile[]): { file: string; locale: string; missing: string[] }[] {
  const groups = new Map<string, LocaleFile[]>();
  for (const f of files) groups.set(f.group, [...(groups.get(f.group) ?? []), f]);
  return [...groups.values()].flatMap((group) => {
    const all = new Set(group.flatMap((f) => f.keys));
    return group.flatMap((f) => {
      const missing = [...all].filter((k) => !f.keys.includes(k)).sort();
      return missing.length ? [{ file: f.file, locale: f.locale, missing }] : [];
    });
  });
}

/** How code refers to a locale file's keys: Flutter getters (`l10n.key`), Apple string keys, `t("a.b")` in JS/TS. */
export type LocaleKind = "arb" | "strings" | "json";
export function localeKindOf(file: string): LocaleKind {
  return file.endsWith(".arb") ? "arb" : file.endsWith(".strings") ? "strings" : "json";
}

/**
 * Keys a locale group defines that no code uses (D-093). A Flutter key is used when a Dart file has `.key`; other keys
 * when some code file has the key as a quoted literal. Advisory: keys built at run time (`t("menu." + id)`) look unused.
 */
export function unusedTranslations(files: LocaleFile[], code: { file: string; text: string }[]): { group: string; files: string[]; unused: string[] }[] {
  const groups = new Map<string, LocaleFile[]>();
  for (const f of files) groups.set(f.group, [...(groups.get(f.group) ?? []), f]);
  const dart = code.filter((c) => c.file.endsWith(".dart")).map((c) => c.text).join("\n");
  const all = code.map((c) => c.text).join("\n");
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...groups.entries()].flatMap(([group, list]) => {
    const kind = localeKindOf(list[0]!.file);
    const keys = [...new Set(list.flatMap((f) => f.keys))].sort();
    const unused = keys.filter((k) => kind === "arb" ? !new RegExp(`\\.${esc(k)}\\b`).test(dart) : !new RegExp(`["'\`]${esc(k)}["'\`]`).test(all));
    return unused.length ? [{ group, files: list.map((f) => f.file), unused }] : [];
  });
}

/** A DTCG dimension `$value` in px: `16`, `"16px"`, `"1rem"` (16px), or `{ value: 16, unit: "px" | "rem" }`. */
function pxOf(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const m = /^\s*(-?\d+(?:\.\d+)?)\s*(px|rem|pt|dp)?\s*$/.exec(value);
    return m ? Number(m[1]) * (m[2] === "rem" ? 16 : 1) : null;
  }
  const v = value as { value?: unknown; unit?: unknown } | null;
  if (v && typeof v.value === "number") return v.value * (v.unit === "rem" ? 16 : 1);
  return null;
}

/** The spacing and radius sizes `tokens.json` defines, by the token's path (`spacing`/`space`/`gap`; `radius`/`radii`/`corner`). */
export function tokenDimensions(tokens: unknown): { spacing: Set<number>; radius: Set<number> } {
  const out = { spacing: new Set<number>(), radius: new Set<number>() };
  for (const [key, t] of flattenTokens(tokens)) {
    const px = pxOf(t.value);
    if (px === null || (t.type && t.type !== "dimension" && t.type !== "number")) continue;
    if (/(^|\.)(radius|radii|corner|rounded)/i.test(key)) out.radius.add(px);
    else if (/(^|\.)(spacing|space|gap|padding|margin|inset)/i.test(key)) out.spacing.add(px);
  }
  return out;
}

/**
 * Spacing and radius literals in code (D-093), per stack: Flutter `EdgeInsets…(12)`, `SizedBox(height: 12)`,
 * `BorderRadius.circular(8)`; SwiftUI `.padding(12)`, `spacing: 12`, `cornerRadius: 8`; CSS `padding: 12px`,
 * `gap`, `margin`, `border-radius`; JS style objects `padding: 12`, `borderRadius: 8`. 0 and 1 (hairlines) are ignored.
 */
export function dimensionLiterals(text: string, file: string): { spacing: number[]; radius: number[] } {
  const spacing: number[] = [], radius: number[] = [];
  const nums = (s: string) => [...s.matchAll(/(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
  const keep = (n: number) => Math.abs(n) > 1;
  const add = (to: number[], ns: number[]) => to.push(...ns.filter(keep).map(Math.abs));
  if (file.endsWith(".dart")) {
    for (const m of text.matchAll(/EdgeInsets(?:Directional)?\.(?:all|symmetric|only|fromLTRB|fromSTEB)\(([^)]*)\)/g)) add(spacing, nums(m[1]!));
    for (const m of text.matchAll(/SizedBox\(\s*(?:height|width)\s*:\s*(\d+(?:\.\d+)?)/g)) add(spacing, [Number(m[1])]);
    for (const m of text.matchAll(/(?:BorderRadius\.circular|Radius\.circular)\(\s*(\d+(?:\.\d+)?)\s*\)/g)) add(radius, [Number(m[1])]);
  } else if (file.endsWith(".swift")) {
    for (const m of text.matchAll(/\.padding\(\s*(?:\.[a-zA-Z]+\s*,\s*)?(\d+(?:\.\d+)?)\s*\)/g)) add(spacing, [Number(m[1])]);
    for (const m of text.matchAll(/\bspacing\s*:\s*(\d+(?:\.\d+)?)/g)) add(spacing, [Number(m[1])]);
    for (const m of text.matchAll(/cornerRadius\s*[:(]\s*(\d+(?:\.\d+)?)/g)) add(radius, [Number(m[1])]);
  } else if (/\.(css|scss|less|vue|svelte)$/.test(file)) {
    for (const m of text.matchAll(/(?:^|[\s;{])(?:padding|margin|gap|row-gap|column-gap)(?:-(?:top|right|bottom|left|inline|block))?\s*:\s*([^;}\n]+)/g)) add(spacing, [...m[1]!.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((x) => Number(x[1])));
    for (const m of text.matchAll(/border(?:-[a-z]+)?-radius\s*:\s*([^;}\n]+)/g)) add(radius, [...m[1]!.matchAll(/(-?\d+(?:\.\d+)?)px/g)].map((x) => Number(x[1])));
  } else if (/\.(tsx?|jsx?)$/.test(file)) {
    for (const m of text.matchAll(/\b(?:padding|margin|gap)(?:Top|Right|Bottom|Left|Horizontal|Vertical|X|Y)?\s*:\s*(\d+(?:\.\d+)?)\b/g)) add(spacing, [Number(m[1])]);
    for (const m of text.matchAll(/\bborder(?:[A-Z][a-z]+)*Radius\s*:\s*(\d+(?:\.\d+)?)\b/g)) add(radius, [Number(m[1])]);
  }
  return { spacing, radius };
}

/** What an accessibility command reported (D-095): axe-core results, or `{ violations: [{ id, impact, nodes? }] }`. */
export interface A11ySummary {
  violations: { id: string; impact: string; nodes: number }[];
  /** Critical or serious findings fail the check; moderate and minor ones warn. */
  blocking: number;
}
export function a11ySummaryOf(json: unknown): A11ySummary | null {
  const list = Array.isArray(json) ? json.flatMap((r) => (r as { violations?: unknown[] }).violations ?? []) : (json as { violations?: unknown[] } | null)?.violations;
  if (!Array.isArray(list)) return null;
  const violations = list.map((v) => {
    const o = v as { id?: unknown; impact?: unknown; nodes?: unknown };
    return { id: String(o.id ?? "unknown"), impact: String(o.impact ?? "moderate"), nodes: Array.isArray(o.nodes) ? o.nodes.length : typeof o.nodes === "number" ? o.nodes : 1 };
  });
  return { violations, blocking: violations.filter((v) => v.impact === "critical" || v.impact === "serious").length };
}

/**
 * Performance numbers a command reported (D-095): `{ metrics: { name: number } }`, or a Lighthouse report (mapped to
 * `lcp_ms`, `cls`, `tbt_ms`, `fcp_ms`, `si_ms` and `performance_score` 0–100).
 */
export function perfMetricsOf(json: unknown): Record<string, number> | null {
  const o = json as { metrics?: Record<string, unknown>; audits?: Record<string, { numericValue?: unknown }>; categories?: { performance?: { score?: unknown } } } | null;
  if (o?.metrics && typeof o.metrics === "object") return Object.fromEntries(Object.entries(o.metrics).filter(([, v]) => typeof v === "number")) as Record<string, number>;
  if (o?.audits) {
    const num = (k: string) => (typeof o.audits?.[k]?.numericValue === "number" ? (o.audits[k]!.numericValue as number) : undefined);
    const m: Record<string, number | undefined> = { lcp_ms: num("largest-contentful-paint"), cls: num("cumulative-layout-shift"), tbt_ms: num("total-blocking-time"), fcp_ms: num("first-contentful-paint"), si_ms: num("speed-index") };
    const score = o.categories?.performance?.score;
    if (typeof score === "number") m["performance_score"] = Math.round(score * 100);
    return Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)) as Record<string, number>;
  }
  return null;
}

/** Budgets missed: a budget named `<metric>_min` is a floor (e.g. `performance_score_min: 90`), any other a ceiling. */
export interface BudgetMiss { metric: string; value: number | null; budget: number; kind: "max" | "min" }
export function overBudget(metrics: Record<string, number>, budgets: Record<string, number>): BudgetMiss[] {
  return Object.entries(budgets).flatMap(([name, budget]): BudgetMiss[] => {
    const min = name.endsWith("_min"), metric = min ? name.slice(0, -4) : name, value = metrics[metric];
    if (value === undefined) return [{ metric, value: null, budget, kind: min ? "min" : "max" }];
    return (min ? value < budget : value > budget) ? [{ metric, value, budget, kind: min ? "min" : "max" }] : [];
  });
}

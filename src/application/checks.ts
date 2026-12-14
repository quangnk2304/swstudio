import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { decodePng, similarity } from "../core/checks/png.js";
import path from "node:path";
import { gateIntegrity } from "../core/artifacts/index.js";
import { a11ySummaryOf, colorLiterals, CommandsSchema, contrastProblems, dimensionLiterals, missingTranslations, overBudget, perfMetricsOf, tokenColors, tokenDimensions, unusedTranslations, type LocaleFile } from "../core/checks/index.js";
import { writeFileAtomic } from "../core/fs/atomic-write.js";
import { readYamlFile } from "../core/fs/yaml.js";
import type { AppContext } from "./environment.js";
import { CHECKS_DIR, ensureGitignore, openProject, type OpenProject } from "./open-project.js";
import { checkArtifacts } from "./review.js";
import { gitleaks, osvScanner, SCANNERS, walk } from "./scanners.js";
import { traceProject } from "./trace.js";

export type CheckStatus = "pass" | "fail" | "warn" | "skipped" | "not installed" | "error";

export interface CheckResult {
  id: string;
  status: CheckStatus;
  /** One line for the table. */
  summary: string;
  details: unknown[];
}

export interface CheckReport {
  root: string;
  ranAt: string;
  results: CheckResult[];
  /** Scanners that are not installed, with how to install them. */
  missingTools: { tool: string; install: string }[];
  /** No result failed or errored (warnings and skipped checks do not count). */
  ok: boolean;
  /** Where the report was written, for the AI to read instead of re-running. */
  file: string;
}

export const CHECKS_FILE = `${CHECKS_DIR}/latest.json`;
const CODE = /\.(dart|swift|kt|kts|java|ts|tsx|js|jsx|vue|svelte|css|scss|less)$/;
const GENERATED = "Generated from docs/spec/design/tokens.json";
const TEST_PATH = /(^|\/)(test|tests|__tests__|integration_test|spec|[^/]*Tests)\//;

const result = (id: string, status: CheckStatus, summary: string, details: unknown[] = []): CheckResult => ({ id, status, summary, details });

/** The product's approved commands: only once the gate that locks `commands.yaml` is approved and its outputs unchanged. */
export function approvedCommands(product: OpenProject, rel: string): { commands: ReturnType<typeof CommandsSchema.parse> } | { reason: string } {
  const stage = product.workflow.stages.find((s) => s.outputs.includes(rel));
  const gate = stage?.gate?.id;
  if (!stage || !gate) return { reason: `no gate of ${product.workflow.id}@${product.workflow.version} locks ${rel}` };
  if (!product.state.approved_gates.includes(gate)) return { reason: `gate ${gate} is not approved yet` };
  if (gateIntegrity(product.root, product.workflow, product.state).stale.some((g) => g.gate === gate)) return { reason: `${rel} changed after gate ${gate}; approve it again first` };
  const file = path.join(product.root, rel);
  if (!existsSync(file)) return { reason: `${rel} does not exist` };
  const parsed = readYamlFile(file, CommandsSchema);
  return parsed.ok ? { commands: parsed.value } : { reason: `${rel} is invalid: ${parsed.reason}` };
}

function runCommand(root: string, env: AppContext["env"], id: string, command: string): CheckResult {
  const r = spawnSync("/bin/sh", ["-c", command], { cwd: root, env: env as NodeJS.ProcessEnv, encoding: "utf8", timeout: 30 * 60_000, maxBuffer: 64 * 1024 * 1024 });
  const tail = `${r.stdout ?? ""}${r.stderr ?? ""}`.trimEnd().split("\n").slice(-30).join("\n");
  if (r.error) return result(id, "error", `${command}: ${r.error.message}`, [{ command, tail }]);
  return result(id, r.status === 0 ? "pass" : "fail", `${command} → exit ${r.status}`, [{ command, exitCode: r.status, tail }]);
}

/**
 * An accessibility or performance command (D-095): it writes its JSON report to $SWSTUDIO_CHECK_OUT; the studio reads
 * it and judges: critical or serious accessibility findings fail, others warn; a missed performance budget fails.
 */
function runReportCommand(root: string, env: AppContext["env"], kind: "a11y" | "perf", platform: string, command: string, budgets: Record<string, number> | undefined): CheckResult {
  const id = `${kind}:${platform}`, rel = `${CHECKS_DIR}/${kind}-${platform}.json`, out = path.join(root, rel);
  mkdirSync(path.dirname(out), { recursive: true });
  rmSync(out, { force: true });
  const ran = runCommand(root, { ...env, SWSTUDIO_CHECK_OUT: out }, id, command);
  if (ran.status !== "pass") return ran;
  let json: unknown = null;
  try {
    json = JSON.parse(readFileSync(out, "utf8"));
  } catch {
    return result(id, "error", `${command} wrote no JSON report to ${rel} ($SWSTUDIO_CHECK_OUT)`, ran.details);
  }
  if (kind === "a11y") {
    const a = a11ySummaryOf(json);
    if (!a) return result(id, "error", `${rel} is not an axe report or { violations: [...] }`);
    return result(id, a.blocking ? "fail" : a.violations.length ? "warn" : "pass", `${a.violations.length} accessibility finding(s), ${a.blocking} critical or serious`, a.violations);
  }
  const metrics = perfMetricsOf(json);
  if (!metrics) return result(id, "error", `${rel} is not a Lighthouse report or { metrics: {...} }`);
  const missed = budgets ? overBudget(metrics, budgets) : [];
  const shown = Object.entries(metrics).map(([k, v]) => `${k} ${v}`).join(", ");
  if (!budgets) return result(id, "warn", `${shown} (no budgets for ${platform} in commands.yaml)`, [{ metrics }]);
  return result(id, missed.length ? "fail" : "pass", missed.length ? `${missed.length} budget(s) missed: ${missed.map((m) => `${m.metric} ${m.value ?? "not reported"} ${m.kind === "min" ? "<" : ">"} ${m.budget}`).join(", ")}` : `${shown}: within budget`, [{ metrics, budgets, missed }]);
}

/**
 * The visual diff (D-096): the `screens` command saves screenshots of the real app into $SWSTUDIO_CHECK_OUT (a folder),
 * named like the design images (`<screen>-<state>.png`); each is compared with `docs/spec/design/screens/` of the same
 * name. Advisory: a screen under 90% alike, or missing, warns.
 */
function runScreens(root: string, env: AppContext["env"], platform: string, command: string, designDir: string): CheckResult {
  const id = `visual:${platform}`, relOut = `${CHECKS_DIR}/screens-${platform}`, out = path.join(root, relOut), design = path.join(root, designDir);
  const designs = existsSync(design) ? readdirSync(design).filter((f) => f.endsWith(".png")).sort() : [];
  if (!designs.length) return result(id, "skipped", `no design images in ${designDir}`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const ran = runCommand(root, { ...env, SWSTUDIO_CHECK_OUT: out }, id, command);
  if (ran.status !== "pass") return ran;
  const rows = designs.map((name) => {
    const shotFile = path.join(out, name);
    if (!existsSync(shotFile)) return { screen: name, score: null as number | null, note: "no screenshot" };
    const a = decodePng(readFileSync(path.join(design, name))), b = decodePng(readFileSync(shotFile));
    if (!a || !b) return { screen: name, score: null, note: "unreadable PNG (8-bit, not interlaced only)" };
    const s = similarity(a, b);
    return { screen: name, score: s.score, note: s.aspectDelta > 0.05 ? `aspect differs by ${Math.round(s.aspectDelta * 100)}%` : "" };
  });
  const off = rows.filter((r) => r.score === null || r.score < 90);
  return result(id, off.length ? "warn" : "pass", `${rows.length - off.length} of ${rows.length} screen(s) at least 90% alike to the design (advisory)`, rows);
}

/** Locale files: Flutter ARB (`app_vi.arb`), Apple `.lproj/*.strings`, and JSON in `locales/`, `i18n/`, `lang/` or `translations/` folders. */
function localeFiles(root: string, files: string[]): LocaleFile[] {
  const read = (f: string) => readFileSync(path.join(root, f), "utf8");
  return files.flatMap((f): LocaleFile[] => {
    try {
      const dir = path.posix.dirname(f);
      if (f.endsWith(".arb")) {
        const locale = /_([A-Za-z]{2,3}(?:[_-][A-Za-z0-9]+)?)\.arb$/.exec(f)?.[1] ?? path.posix.basename(f, ".arb");
        return [{ group: dir, locale, file: f, keys: Object.keys(JSON.parse(read(f)) as object).filter((k) => !k.startsWith("@")) }];
      }
      const lproj = /^(.*\/)?([^/]+)\.lproj\/([^/]+\.strings)$/.exec(f);
      if (lproj) return [{ group: `${lproj[1] ?? ""}${lproj[3]}`, locale: lproj[2]!, file: f, keys: [...read(f).matchAll(/^\s*"((?:[^"\\]|\\.)*)"\s*=/gm)].map((m) => m[1]!) }];
      if (f.endsWith(".json") && /(^|\/)(locales|i18n|lang|translations)$/.test(dir)) {
        const flat = (o: unknown, at: string[]): string[] =>
          o && typeof o === "object" && !Array.isArray(o) ? Object.entries(o).flatMap(([k, v]) => flat(v, [...at, k])) : [at.join(".")];
        return [{ group: dir, locale: path.posix.basename(f, ".json"), file: f, keys: flat(JSON.parse(read(f)), []) }];
      }
    } catch {
      // unreadable or not JSON: not a locale file the check can use
    }
    return [];
  });
}

/**
 * `swstudio check` (UPGRADE_PLAN P5, D-070): every deterministic check in one report, written to `.swstudio/checks/latest.json`
 * so the AI reuses the numbers instead of re-running. Commands come only from the approved `commands.yaml`.
 */
export function runChecks(ctx: AppContext, input: { commands: boolean }): CheckReport {
  const product = openProject({ ...ctx, line: "product" });
  const { root } = product;
  const spec = product.workflow.spec_files ?? {};
  const results: CheckResult[] = [];

  if (!input.commands) results.push(result("commands", "skipped", "skipped (--no-commands)"));
  else if (!spec.commands) results.push(result("commands", "skipped", "the workflow names no commands file"));
  else {
    const approved = approvedCommands(product, spec.commands);
    if ("reason" in approved) results.push(result("commands", "skipped", approved.reason));
    else {
      for (const [platform, cmds] of Object.entries(approved.commands.platforms)) {
        for (const kind of ["test", "lint"] as const) if (cmds[kind]) results.push(runCommand(root, ctx.env, `${kind}:${platform}`, cmds[kind]!));
        for (const kind of ["a11y", "perf"] as const) if (cmds[kind]) results.push(runReportCommand(root, ctx.env, kind, platform, cmds[kind]!, approved.commands.budgets?.[platform]));
        if (cmds.screens) results.push(runScreens(root, ctx.env, platform, cmds.screens, spec.tokens ? path.posix.join(path.posix.dirname(spec.tokens), "screens") : "docs/spec/design/screens"));
      }
      if (!results.length) results.push(result("commands", "skipped", `${spec.commands} has no test or lint commands`));
    }
  }

  try {
    const trace = traceProject(ctx);
    results.push(trace.missing.length
      ? result("trace", "skipped", `missing ${trace.missing.join(", ")}`)
      : result("trace", trace.ok ? "pass" : "fail", `${trace.rows.length} id(s), ${trace.rows.filter((r) => !r.tasks.length || !r.tests.length).length} without task or test, ${trace.unknown.length} unknown`, [...trace.rows, ...trace.unknown]));
  } catch (error) {
    results.push(result("trace", "skipped", error instanceof Error ? error.message : String(error)));
  }
  const artifacts = checkArtifacts(ctx);
  results.push(result("artifacts", artifacts.ok ? "pass" : "fail", `${artifacts.problems.length} file(s) with problems in ${artifacts.stages.length} stage(s)`, artifacts.problems));

  const secrets = gitleaks(root, ctx.env);
  results.push(secrets.status === "ran"
    ? result("gitleaks", secrets.findings.length ? "fail" : "pass", `${secrets.findings.length} secret(s) (values never recorded)`, secrets.findings)
    : result("gitleaks", secrets.status === "failed" ? "error" : "not installed", secrets.status === "failed" ? secrets.reason : "not installed"));
  const deps = osvScanner(root, ctx.env);
  results.push(deps.status === "ran"
    ? result("osv-scanner", deps.findings.some((f) => f.ids.length) ? "fail" : "pass", `${deps.findings.filter((f) => f.ids.length).length} vulnerable package(s)`, deps.findings)
    : result("osv-scanner", deps.status === "failed" ? "error" : "not installed", deps.status === "failed" ? deps.reason : "not installed"));

  const files = walk(root, 12).filter((f) => !f.endsWith("/"));
  const tokensFile = spec.tokens && path.join(root, spec.tokens);
  let tokens: unknown = null;
  if (tokensFile && existsSync(tokensFile)) {
    try {
      tokens = JSON.parse(readFileSync(tokensFile, "utf8"));
    } catch (error) {
      results.push(result("contrast", "error", `${spec.tokens} is not JSON: ${error instanceof Error ? error.message : String(error)}`));
    }
  }
  if (tokens === null) {
    if (!results.some((r) => r.id === "contrast")) results.push(result("contrast", "skipped", spec.tokens ? `${spec.tokens} does not exist` : "the workflow names no tokens file"));
    results.push(result("token-drift", "skipped", "no design tokens"));
  } else {
    const contrast = contrastProblems(tokens);
    results.push(result("contrast", contrast.problems.length ? "fail" : contrast.pairs ? "pass" : "skipped", contrast.pairs ? `${contrast.problems.length} of ${contrast.pairs} text/background pair(s) below WCAG AA (4.5:1)` : "no on-<role> token pairs", contrast.problems));
    // colors, and spacing and radii (D-093) when the tokens define a scale for them; advisory
    const known = tokenColors(tokens), dims = tokenDimensions(tokens), uniq = (ns: number[]) => [...new Set(ns)].sort((a, b) => a - b);
    const drift = files
      .filter((f) => CODE.test(f) && !TEST_PATH.test(f))
      .flatMap((f) => {
        const text = readFileSync(path.join(root, f), "utf8");
        if (text.includes(GENERATED)) return [];
        const colors = [...new Set(colorLiterals(text).filter((c) => !known.has(c)))];
        const lit = dimensionLiterals(text, f);
        const spacing = dims.spacing.size ? uniq(lit.spacing.filter((n) => !dims.spacing.has(n))) : [];
        const radius = dims.radius.size ? uniq(lit.radius.filter((n) => !dims.radius.has(n))) : [];
        return colors.length || spacing.length || radius.length ? [{ file: f, colors, spacing, radius }] : [];
      });
    const scales = [dims.spacing.size ? "spacing" : "", dims.radius.size ? "radii" : ""].filter(Boolean);
    results.push(result("token-drift", drift.length ? "warn" : "pass", `${drift.length} file(s) with colors${scales.length ? `, ${scales.join(", ")}` : ""} not in ${spec.tokens} (advisory)`, drift));
  }

  const locales = localeFiles(root, files);
  const missing = missingTranslations(locales);
  results.push(locales.length
    ? result("l10n", missing.length ? "fail" : "pass", `${missing.reduce((n, m) => n + m.missing.length, 0)} missing translation(s) in ${locales.length} locale file(s)`, missing)
    : result("l10n", "skipped", "no locale files found"));
  // keys no code uses (D-093): advisory, since keys built at run time look unused
  if (locales.length) {
    const code = files.filter((f) => CODE.test(f) && !TEST_PATH.test(f) && !/(^|\/)(app_localizations[^/]*\.dart|[^/]*\.g\.dart)$/.test(f)).map((f) => ({ file: f, text: readFileSync(path.join(root, f), "utf8") }));
    const unused = unusedTranslations(locales, code);
    results.push(result("l10n-unused", unused.length ? "warn" : "pass", `${unused.reduce((n, u) => n + u.unused.length, 0)} translation key(s) no code uses (advisory)`, unused));
  }

  const report: Omit<CheckReport, "file"> = {
    root,
    ranAt: new Date().toISOString(),
    results,
    missingTools: SCANNERS.filter((s) => results.find((r) => r.id === s.id)?.status === "not installed").map((s) => ({ tool: s.id, install: s.install })),
    ok: results.every((r) => r.status !== "fail" && r.status !== "error"),
  };
  ensureGitignore(root);
  mkdirSync(path.join(root, CHECKS_DIR), { recursive: true });
  writeFileAtomic(path.join(root, CHECKS_FILE), `${JSON.stringify(report, null, 2)}\n`);
  return { ...report, file: CHECKS_FILE };
}

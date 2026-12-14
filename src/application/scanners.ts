import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { STUDIO_DIR } from "../core/project/index.js";
import type { AppContext } from "./environment.js";

/** Scanners used by `check` (UPGRADE_PLAN P5). They run only when installed; nothing is downloaded. */
export const SCANNERS = [
  { id: "gitleaks", install: "brew install gitleaks" },
  { id: "osv-scanner", install: "brew install osv-scanner" },
] as const;

/** A secret finding: where and which rule, never the value (UPGRADE_PLAN P2c). */
export interface SecretFinding {
  file: string;
  line: number;
  rule: string;
  commit: string;
}

export type ToolRun<T> = { status: "not installed" } | { status: "failed"; reason: string } | { status: "ran"; findings: T[] };

export const SKIP = new Set([".git", "node_modules", "build", "dist", ".dart_tool", "Pods", ".build", "DerivedData", ".gradle", "vendor", ".venv", STUDIO_DIR]);

/** Relative paths up to `depth` levels below `dir`, skipping build output and dependencies. Sorted, so scans are repeatable. */
export function walk(dir: string, depth: number, rel = ""): string[] {
  if (depth < 0) return [];
  let entries;
  try {
    entries = readdirSync(path.join(dir, rel), { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((e) => !SKIP.has(e.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((e) => {
      const p = rel ? `${rel}/${e.name}` : e.name;
      return e.isDirectory() ? [`${p}/`, ...walk(dir, depth - 1, p)] : e.isFile() ? [p] : [];
    });
}

export function runTool<T>(command: string, args: string[], parse: (out: string) => T[], env: AppContext["env"]): ToolRun<T> {
  const r = spawnSync(command, args, { encoding: "utf8", env: env as NodeJS.ProcessEnv, timeout: 120_000, maxBuffer: 64 * 1024 * 1024 });
  if ((r.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") return { status: "not installed" };
  try {
    if (r.error) throw r.error;
    return { status: "ran", findings: parse(r.stdout) };
  } catch (error) {
    return { status: "failed", reason: error instanceof Error ? error.message : String(error) };
  }
}

export function gitleaks(dir: string, env: AppContext["env"]): ToolRun<SecretFinding> {
  const out = mkdtempSync(path.join(tmpdir(), "swstudio-gitleaks-"));
  const report = path.join(out, "report.json");
  try {
    return runTool("gitleaks", ["detect", "--source", dir, "--no-banner", "--redact", "--exit-code", "0", "--report-format", "json", "--report-path", report], () => {
      const found = JSON.parse(readFileSync(report, "utf8") || "[]") as { File?: string; StartLine?: number; RuleID?: string; Commit?: string }[];
      // Only location and rule are kept: the secret and its matched text never leave gitleaks' report, which is deleted.
      return found.map((f) => ({ file: f.File ?? "", line: f.StartLine ?? 0, rule: f.RuleID ?? "", commit: f.Commit ?? "" }));
    }, env);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

export function osvScanner(dir: string, env: AppContext["env"]) {
  return runTool("osv-scanner", ["--format", "json", "--recursive", dir], (stdout) => {
    const parsed = JSON.parse(stdout || "{}") as { results?: { packages?: { package?: { name?: string }; vulnerabilities?: { id?: string }[] }[] }[] };
    return (parsed.results ?? []).flatMap((r) => r.packages ?? []).map((p) => ({ package: p.package?.name ?? "", ids: (p.vulnerabilities ?? []).map((v) => v.id ?? "") }));
  }, env);
}


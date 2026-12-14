import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { parseDocument } from "yaml";
import { z } from "zod";
import { StudioError } from "../errors/index.js";
import { writeFileAtomic } from "../fs/atomic-write.js";
import { readYamlFile } from "../fs/yaml.js";
import { DEFAULT_LANGUAGE, DesignProviderSchema, LanguageSchema, type DesignProvider, type Language } from "../project/index.js";

/**
 * A model that runs on this machine (D-106): either `url` of a server already running (OpenAI-compatible), or `server` +
 * `model`, which the studio starts on demand and stops afterwards. Machine paths, so they live in the user config only.
 */
export const LocalModelSchema = z.strictObject({
  server: z.string().min(1).optional(),
  model: z.string().min(1).optional(),
  url: z.url().optional(),
  /** Context size passed to the server it starts. */
  context: z.number().int().min(2048).optional(),
  /** Chromium-based browser that renders screens to PNG and measures their layout. */
  browser: z.string().min(1).optional(),
});
export const LOCAL_MODEL_KEYS = ["server", "model", "url", "context", "browser"] as const;
export type LocalModelKey = (typeof LOCAL_MODEL_KEYS)[number];

export interface LocalModel {
  server: string | null;
  model: string | null;
  url: string | null;
  context: number;
  browser: string | null;
}

export const ConfigSchema = z.strictObject({
  projects_root: z.string().min(1),
  workflow_roots: z.array(z.string().min(1)).min(1),
  language: LanguageSchema.optional(),
  design_provider: DesignProviderSchema.optional(),
  /** Cost and safety limits of `swstudio run` and the generated workflows (UPGRADE_PLAN P4, A6). */
  run: z
    .strictObject({
      max_budget_usd: z.number().positive().optional(),
      max_fix_rounds: z.number().int().min(1).max(10).optional(),
      concurrency: z.number().int().min(1).max(8).optional(),
      /** Extra hosts the headless sandbox may reach, beyond the package registries of the approved platforms. */
      allowed_domains: z.array(z.string().min(1)).optional(),
    })
    .optional(),
  /** Token budgets (UPGRADE_PLAN P6): fresh tokens (input, output, cache writes) per stage and per `swstudio run`. */
  budget: z
    .strictObject({
      tokens_per_stage: z.number().int().positive().optional(),
      tokens_per_run: z.number().int().positive().optional(),
      /** `api`: costs are real money and shown in dollars; `subscription` (default): tokens only. */
      billing: z.enum(["subscription", "api"]).optional(),
    })
    .optional(),
  local_model: LocalModelSchema.optional(),
});

export interface Budget {
  tokensPerStage: number;
  tokensPerRun: number;
  billing: "subscription" | "api";
}

export interface RunLimits {
  /** Per stage run (`claude -p --max-budget-usd`). */
  maxBudgetUsd: number;
  maxFixRounds: number;
  concurrency: number;
  allowedDomains: string[];
}

export interface Config {
  path: string;
  projectsRoot: string;
  workflowRoots: string[];
  language: Language;
  /** null: not chosen; the project decides (UPGRADE_PLAN §4.1). */
  designProvider: DesignProvider | null;
  run: RunLimits;
  budget: Budget;
  localModel: LocalModel;
}

export function resolveConfigPath(env: Record<string, string | undefined>): string {
  return env["SWSTUDIO_CONFIG"] || path.join(homedir(), ".config", "swstudio", "config.yaml");
}

function resolveConfigEntry(value: string, configDir: string): string {
  const expanded = value === "~" || value.startsWith("~/") ? path.join(homedir(), value.slice(1)) : value;
  return path.resolve(configDir, expanded);
}

const EXAMPLE = "projects_root: /path/to/Projects\nworkflow_roots:\n  - /path/to/ai-software-studio/workflows";

export function loadConfig(configPath: string): Config {
  if (!existsSync(configPath)) {
    throw new StudioError(
      "ConfigMissing",
      {
        what: `No AI Software Studio config found at ${configPath}.`,
        why: "The studio needs to know where projects live and where workflows are installed.",
        next: `Create ${configPath} with:\n${EXAMPLE}\n  (or point SWSTUDIO_CONFIG at another file).`,
      },
      { path: configPath },
    );
  }
  const parsed = readYamlFile(configPath, ConfigSchema);
  if (!parsed.ok) {
    throw new StudioError(
      "ConfigInvalid",
      {
        what: `Config ${configPath} is invalid.`,
        why: parsed.reason,
        next: `Fix the file so it matches:\n${EXAMPLE}`,
      },
      { path: configPath },
    );
  }
  const configDir = path.dirname(configPath);
  const lm = parsed.value.local_model;
  return {
    path: configPath,
    projectsRoot: resolveConfigEntry(parsed.value.projects_root, configDir),
    workflowRoots: parsed.value.workflow_roots.map((root) => resolveConfigEntry(root, configDir)),
    language: parsed.value.language ?? DEFAULT_LANGUAGE,
    designProvider: parsed.value.design_provider ?? null,
    // Conservative defaults: one stage costs at most $5, a task gets three fix rounds, two tasks run at once.
    run: {
      maxBudgetUsd: parsed.value.run?.max_budget_usd ?? 5,
      maxFixRounds: parsed.value.run?.max_fix_rounds ?? 3,
      concurrency: parsed.value.run?.concurrency ?? 2,
      allowedDomains: parsed.value.run?.allowed_domains ?? [],
    },
    // Conservative: about one large document stage per stage budget, three per run.
    budget: {
      tokensPerStage: parsed.value.budget?.tokens_per_stage ?? 2_000_000,
      tokensPerRun: parsed.value.budget?.tokens_per_run ?? 6_000_000,
      billing: parsed.value.budget?.billing ?? "subscription",
    },
    localModel: {
      server: lm?.server ? resolveConfigEntry(lm.server, configDir) : null,
      model: lm?.model ? resolveConfigEntry(lm.model, configDir) : null,
      url: lm?.url ?? null,
      context: lm?.context ?? 32768,
      browser: lm?.browser ? resolveConfigEntry(lm.browser, configDir) : null,
    },
  };
}

/** Sets one top-level key in a loaded (so already valid) config file, keeping its comments and layout. */
export function setConfigValue(config: Config, key: "language" | "design_provider", value: string): void {
  const doc = parseDocument(readFileSync(config.path, "utf8"));
  doc.set(key, value);
  writeFileAtomic(config.path, doc.toString({ lineWidth: 0 }));
}

/** Sets one `local_model` key of the user config after validating it; an empty value removes the key. */
export function setConfigLocalModel(config: Config, key: LocalModelKey, value: string): void {
  const doc = parseDocument(readFileSync(config.path, "utf8"));
  const current = (doc.toJS() as { local_model?: Record<string, unknown> }).local_model ?? {};
  const next: Record<string, unknown> = { ...current };
  if (value === "") delete next[key];
  else next[key] = key === "context" ? Number(value) : value;
  const parsed = LocalModelSchema.safeParse(next);
  if (!parsed.success) {
    throw new StudioError("InputInvalid", {
      what: `local-model.${key} = "${value}" is not valid.`,
      why: parsed.error.issues.map((i) => `${i.path.join(".") || key}: ${i.message}`).join("; "),
      next: "server, model and browser are file paths; url looks like http://127.0.0.1:8080; context is a number of tokens.",
    });
  }
  if (Object.keys(parsed.data).length) doc.set("local_model", parsed.data);
  else doc.delete("local_model");
  writeFileAtomic(config.path, doc.toString({ lineWidth: 0 }));
}

export function assertProjectsRootExists(config: Config): void {
  if (!existsSync(config.projectsRoot) || !statSync(config.projectsRoot).isDirectory()) {
    throw new StudioError("ConfigInvalid", {
      what: `projects_root ${config.projectsRoot} does not exist.`,
      why: "New projects are created inside projects_root, and the studio never creates it implicitly.",
      next: `Create the directory, or change projects_root in ${config.path}.`,
    });
  }
}

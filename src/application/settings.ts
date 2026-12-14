import path from "node:path";
import { loadConfig, LOCAL_MODEL_KEYS, resolveConfigPath, setConfigLocalModel, setConfigValue, type LocalModel, type LocalModelKey } from "../core/config/index.js";
import { StudioError } from "../core/errors/index.js";
import { writeFileAtomic } from "../core/fs/atomic-write.js";
import { toYaml } from "../core/fs/yaml.js";
import { DesignProviderSchema, LanguageSchema, loadProjectMeta, PROJECT_FILE, type DesignProvider, type Language } from "../core/project/index.js";
import { listWorkflows, resolveWorkflow } from "../core/registry/index.js";
import { loadEnvironment } from "./environment.js";
import { locateProjectRoot } from "./open-project.js";
import type { AppContext } from "./environment.js";
import { withProjectLock } from "./open-project.js";

export interface LanguageSetting {
  language: Language;
  /** Where the value was written: the user config, or the project in `ctx.cwd`. */
  scope: "global" | "project";
  path: string;
}

export interface DesignProviderSetting {
  designProvider: DesignProvider;
  scope: "global" | "project";
  path: string;
}

export function parseLanguage(value: string): Language {
  const parsed = LanguageSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  throw new StudioError("InputInvalid", {
    what: `Unknown language "${value}".`,
    why: `Supported languages: ${LanguageSchema.options.join(", ")}.`,
    next: "Pass one of the supported languages.",
  });
}

/** Shape check only; which providers exist is the workflow's (D-107), checked by `setDesignProvider`. */
export function parseDesignProvider(value: string): DesignProvider {
  const parsed = DesignProviderSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  throw new StudioError("InputInvalid", {
    what: `Unknown design provider "${value}".`,
    why: "A design provider is a kebab-case id a workflow declares, e.g. claude-design or local-model.",
    next: "Pass one of the design providers the workflow supports.",
  });
}

export interface DesignProviderChoice {
  id: string;
  skill: string;
  description: string;
}

/**
 * Design providers a setting may name (D-107): the project's workflow's for `project` scope, else those of every
 * installed workflow. Empty when no workflow has a design.
 */
export function listDesignProviders(ctx: AppContext, scope: "global" | "project" = "project"): DesignProviderChoice[] {
  const { registry } = loadEnvironment(ctx);
  const workflows = scope === "project" ? [resolveWorkflow(registry, loadProjectMeta(locateProjectRoot(ctx)).workflow)] : listWorkflows(registry);
  const out = new Map<string, DesignProviderChoice>();
  for (const w of workflows) for (const p of w.design_providers ?? []) if (!out.has(p.id)) out.set(p.id, p);
  return [...out.values()];
}

/** The config default language (project overrides are read with the project). */
export function getConfigLanguage(ctx: AppContext): Language {
  return loadConfig(resolveConfigPath(ctx.env)).language;
}

/** Writes one key to the user config, or to `.swstudio/project.yaml` of the project at `ctx.cwd`. Returns the file written. */
function writeSetting(ctx: AppContext, key: "language" | "design_provider", value: string, scope: "global" | "project"): string {
  const config = loadConfig(resolveConfigPath(ctx.env));
  if (scope === "global") {
    setConfigValue(config, key, value);
    return config.path;
  }
  return withProjectLock(ctx, "config", (root) => {
    const file = path.join(root, PROJECT_FILE);
    writeFileAtomic(file, toYaml({ ...loadProjectMeta(root), [key]: value }));
    return file;
  });
}

/** `config set language`. Next runs use it. */
export function setLanguage(ctx: AppContext, language: Language, scope: "global" | "project"): LanguageSetting {
  return { language, scope, path: writeSetting(ctx, "language", language, scope) };
}

/** `config set design-provider`: usually per project, once the Human confirms the design brief's proposal. */
export function setDesignProvider(ctx: AppContext, designProvider: DesignProvider, scope: "global" | "project"): DesignProviderSetting {
  const choices = listDesignProviders(ctx, scope);
  if (!choices.some((p) => p.id === designProvider)) {
    throw new StudioError("InputInvalid", {
      what: `Unknown design provider "${designProvider}".`,
      why: choices.length
        ? `${scope === "project" ? "This project's workflow supports" : "Installed workflows support"}: ${choices.map((p) => p.id).join(", ")}.`
        : "No installed workflow declares design providers.",
      next: "Pass one of the supported design providers.",
    });
  }
  return { designProvider, scope, path: writeSetting(ctx, "design_provider", designProvider, scope) };
}

export interface LocalModelSetting {
  key: LocalModelKey;
  /** null: removed. */
  value: string | null;
  path: string;
  localModel: LocalModel;
}

/** `config set local-model.<key> <value>` (D-106): machine paths, so always in the user config. An empty value removes the key. */
export function setLocalModelSetting(ctx: AppContext, key: string, value: string): LocalModelSetting {
  if (!(LOCAL_MODEL_KEYS as readonly string[]).includes(key)) {
    throw new StudioError("InputInvalid", {
      what: `Unknown setting "local-model.${key}".`,
      why: `local-model settings: ${LOCAL_MODEL_KEYS.join(", ")}.`,
      next: "Run `swstudio config set local-model.server <path>` (or model, url, context, browser).",
    });
  }
  const configPath = resolveConfigPath(ctx.env);
  setConfigLocalModel(loadConfig(configPath), key as LocalModelKey, value);
  return { key: key as LocalModelKey, value: value === "" ? null : value, path: configPath, localModel: loadConfig(configPath).localModel };
}


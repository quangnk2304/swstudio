import { createRequire } from "node:module";
import { loadConfig, resolveConfigPath, type Config } from "../core/config/index.js";
import { loadRegistry, type Registry } from "../core/registry/index.js";

// Resolves from both src/application and dist/application.
export const { version: STUDIO_VERSION } = createRequire(import.meta.url)("../../package.json") as { version: string };

/** What every use case needs from its caller (CLI today, other interfaces later). */
export interface AppContext {
  cwd: string;
  env: Record<string, string | undefined>;
  /** Which line project commands act on: `product`, a change id, or (unset) the active change, else the product (P2c). */
  line?: string;
}

export interface Environment {
  config: Config;
  registry: Registry;
}

export function loadEnvironment(ctx: AppContext): Environment {
  const config = loadConfig(resolveConfigPath(ctx.env));
  return { config, registry: loadRegistry(config.workflowRoots, STUDIO_VERSION) };
}

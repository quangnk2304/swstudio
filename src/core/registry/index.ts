import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { StudioError } from "../errors/index.js";
import { formatIssues, parseYamlText } from "../fs/yaml.js";
import { IdSchema, VersionSchema, workflowKey, type WorkflowRef } from "../project/index.js";
import { validateInstructions } from "../instructions/index.js";
import { ManifestSchema, type Workflow } from "../workflow/schema.js";
import { stageChain, TEMPLATE_DIR, validateManifest, validateTemplate } from "../workflow/validate.js";

export const MANIFEST_FILE = "workflow.yaml";

export interface Diagnostic {
  path: string;
  /** `id@version` when it could be read safely from the manifest. */
  key?: string;
  problems: string[];
}

export interface Registry {
  /** Runnable workflows by `id@version`. */
  entries: Map<string, Workflow>;
  /** Known keys that are invalid or duplicated; never runnable. */
  invalid: Map<string, Diagnostic[]>;
  /** Every problem found, including manifests without a readable identity. */
  diagnostics: Diagnostic[];
}

const SKIP_DIRS = new Set([TEMPLATE_DIR, "node_modules"]);

/** Finds manifests; stops descending once a directory holds workflow.yaml (DECISIONS D-014). */
export function discoverManifests(root: string): string[] {
  const manifest = path.join(root, MANIFEST_FILE);
  if (existsSync(manifest)) return [manifest];
  return readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith(".") && !SKIP_DIRS.has(e.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((e) => discoverManifests(path.join(root, e.name)));
}

function versionParts(version: string): number[] {
  const parts = version.split(".").map(Number);
  while (parts.length < 3) parts.push(0);
  return parts;
}

/** Problem when `requires` (e.g. `swstudio >=0.4`) asks for a newer studio than `engineVersion`. */
export function engineProblem(requires: string | undefined, engineVersion: string): string | null {
  if (!requires) return null;
  const min = versionParts(requires.slice(requires.indexOf(">=") + 2));
  const have = versionParts(engineVersion);
  const i = min.findIndex((n, k) => n !== have[k]);
  if (i === -1 || have[i]! > min[i]!) return null;
  return `requires ${requires}, but this studio is ${engineVersion}; upgrade the studio to use this workflow`;
}

type Loaded = { manifestPath: string; key?: string; workflow?: Workflow; problems: string[] };

function loadManifest(manifestPath: string, engineVersion: string | undefined): Loaded {
  const parsed = parseYamlText(readFileSync(manifestPath, "utf8"));
  if (!parsed.ok) return { manifestPath, problems: [parsed.reason] };

  const raw = parsed.value as Record<string, unknown> | null;
  const id = IdSchema.safeParse(raw?.["id"]);
  const version = VersionSchema.safeParse(raw?.["version"]);
  const key = id.success && version.success ? workflowKey({ id: id.data, version: version.data }) : undefined;

  const schema = ManifestSchema.safeParse(raw);
  if (!schema.success) return { manifestPath, key, problems: [formatIssues(schema.error)] };
  const engine = engineVersion === undefined ? null : engineProblem(schema.data.requires, engineVersion);
  if (engine) return { manifestPath, key, problems: [engine] };

  const dir = path.dirname(manifestPath);
  const problems = [...validateManifest(schema.data), ...validateTemplate(schema.data, dir), ...validateInstructions(schema.data, dir)];
  if (problems.length) return { manifestPath, key, problems };

  const chain = stageChain(schema.data, []) ?? schema.data.stages;
  return { manifestPath, key, problems, workflow: { ...schema.data, stages: chain, dir, manifestPath } };
}

/** Loads every manifest under the roots, isolating errors per manifest and per key. `engineVersion` enables `requires` checks. */
export function loadRegistry(roots: string[], engineVersion?: string): Registry {
  const registry: Registry = { entries: new Map(), invalid: new Map(), diagnostics: [] };
  const loaded: Loaded[] = [];
  for (const root of roots) {
    if (!existsSync(root) || !statSync(root).isDirectory()) {
      registry.diagnostics.push({ path: root, problems: ["workflow root does not exist or is not a directory"] });
      continue;
    }
    loaded.push(...discoverManifests(root).map((m) => loadManifest(m, engineVersion)));
  }

  const byKey = new Map<string, Loaded[]>();
  for (const item of loaded) {
    if (!item.key) {
      registry.diagnostics.push({ path: item.manifestPath, problems: item.problems });
      continue;
    }
    byKey.set(item.key, [...(byKey.get(item.key) ?? []), item]);
  }

  for (const [key, items] of byKey) {
    if (items.length > 1) {
      // Never first-wins or last-wins: every manifest for a duplicated key is excluded.
      const paths = items.map((i) => i.manifestPath);
      const diags = items.map((i) => ({
        path: i.manifestPath,
        key,
        problems: [`duplicate ${key}; also declared by: ${paths.filter((p) => p !== i.manifestPath).join(", ")}`, ...i.problems],
      }));
      registry.invalid.set(key, diags);
      registry.diagnostics.push(...diags);
    } else if (items[0]!.workflow) {
      registry.entries.set(key, items[0]!.workflow);
    } else {
      const diag = { path: items[0]!.manifestPath, key, problems: items[0]!.problems };
      registry.invalid.set(key, [diag]);
      registry.diagnostics.push(diag);
    }
  }
  return registry;
}

export function listWorkflows(registry: Registry): Workflow[] {
  return [...registry.entries.values()].sort(
    (a, b) =>
      a.id.localeCompare(b.id) ||
      a.version.localeCompare(b.version, undefined, { numeric: true }),
  );
}

/** Exact-version resolution. Precedence: invalid key → WorkflowInvalid; unknown id → WorkflowNotFound; else WorkflowVersionUnavailable. */
export function resolveWorkflow(registry: Registry, ref: WorkflowRef): Workflow {
  const key = workflowKey(ref);
  const invalid = registry.invalid.get(key);
  if (invalid) {
    throw new StudioError(
      "WorkflowInvalid",
      {
        what: `Workflow ${key} is invalid and cannot be used.`,
        why: invalid.map((d) => `${d.path}: ${d.problems.join("; ")}`).join("\n        "),
        next: "Fix the workflow manifest(s) listed above. Other workflows are unaffected.",
      },
      { key, diagnostics: invalid },
    );
  }
  const workflow = registry.entries.get(key);
  if (workflow) return workflow;

  const versions = [...registry.entries.keys(), ...registry.invalid.keys()]
    .filter((k) => k.startsWith(`${ref.id}@`))
    .map((k) => k.slice(ref.id.length + 1));
  if (versions.length === 0) {
    throw new StudioError(
      "WorkflowNotFound",
      {
        what: `Workflow "${ref.id}" was not found.`,
        why: "No configured workflow root contains a manifest with this id.",
        next: "Check workflow_roots in your config, or reinstall the workflow. Projects are never migrated silently.",
      },
      { key },
    );
  }
  throw new StudioError(
    "WorkflowVersionUnavailable",
    {
      what: `Workflow ${key} is not available.`,
      why: `Projects bind an exact version; installed versions of "${ref.id}": ${versions.join(", ")}.`,
      next: `Install ${key} alongside the others (e.g. workflows/${ref.id}/${ref.version}/).`,
    },
    { key, versions },
  );
}

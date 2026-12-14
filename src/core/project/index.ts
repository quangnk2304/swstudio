import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { StudioError } from "../errors/index.js";
import { readYamlFile } from "../fs/yaml.js";

export const STUDIO_DIR = ".swstudio";
export const PROJECT_FILE = `${STUDIO_DIR}/project.yaml`;
export const STATE_FILE = `${STUDIO_DIR}/state.yaml`;
export const HISTORY_FILE = `${STUDIO_DIR}/history.jsonl`;
export const STATUS_DOCUMENT = "AI_STATUS.md";
/** One folder per change after release (P2c): `<id>/change.yaml` and `<id>/state.yaml`. */
export const CHANGES_DIR = `${STUDIO_DIR}/changes`;
export const changeFile = (id: string) => `${CHANGES_DIR}/${id}/change.yaml`;
export const changeStateFile = (id: string) => `${CHANGES_DIR}/${id}/state.yaml`;

export const IdSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be lowercase kebab-case");
export const VersionSchema = z.string().regex(/^\d+\.\d+\.\d+$/, "must be an exact version like 1.2.3");

/** Language the Human reads and the AI writes artifacts in (UPGRADE_PLAN §8). */
export const LANGUAGES = ["en", "vi"] as const;
export const LanguageSchema = z.enum(LANGUAGES);
export type Language = z.infer<typeof LanguageSchema>;
export const DEFAULT_LANGUAGE: Language = "vi";

/**
 * Tool that draws the design (UPGRADE_PLAN §4.1, D-054, D-107). The studio assumes none: unset until the Human picks one,
 * usually at `design-brief`. Workflows declare the providers they support (`design_providers`); Core only knows the id shape.
 */
export const DesignProviderSchema = IdSchema;
export type DesignProvider = z.infer<typeof DesignProviderSchema>;

export const WorkflowRefSchema = z.strictObject({ id: IdSchema, version: VersionSchema });
export type WorkflowRef = z.infer<typeof WorkflowRefSchema>;

export const ProjectMetaSchema = z.strictObject({
  schema_version: z.literal(1),
  project: z.strictObject({ id: IdSchema, name: z.string().min(1) }),
  workflow: WorkflowRefSchema,
  studio: z.strictObject({ created_with: VersionSchema }),
  /** Project override of the config `language`. */
  language: LanguageSchema.optional(),
  /** Project override of the config `design_provider`. */
  design_provider: DesignProviderSchema.optional(),
});
export type ProjectMeta = z.infer<typeof ProjectMetaSchema>;

/** `.swstudio/changes/<id>/change.yaml`: a change bound to its own workflow (UPGRADE_PLAN P2c, D-056). */
export const ChangeMetaSchema = z.strictObject({
  schema_version: z.literal(1),
  change: z.strictObject({ id: IdSchema, title: z.string().min(1), profile: IdSchema }),
  workflow: WorkflowRefSchema,
  /** Release tag the change branched from; null without git or before any release tag. */
  base: z.string().min(1).nullable(),
  created_at: z.string().min(1),
});
export type ChangeMeta = z.infer<typeof ChangeMetaSchema>;

export function workflowKey(ref: WorkflowRef): string {
  return `${ref.id}@${ref.version}`;
}

/** Lowercase kebab-case slug; strips diacritics (incl. Vietnamese đ). Returns "" when nothing usable remains. */
export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Walks up from `cwd` to the nearest directory containing `.swstudio/project.yaml`. */
export function findProjectRoot(cwd: string): string {
  let dir = path.resolve(cwd);
  for (;;) {
    if (existsSync(path.join(dir, PROJECT_FILE))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new StudioError(
        "ProjectNotFound",
        {
          what: `No AI Software Studio project found at or above ${cwd}.`,
          why: `None of these directories contains ${PROJECT_FILE}.`,
          next: "cd into a project directory, or create one with `swstudio new`.",
        },
        { cwd },
      );
    }
    dir = parent;
  }
}

export function loadProjectMeta(root: string): ProjectMeta {
  const file = path.join(root, PROJECT_FILE);
  const parsed = readYamlFile(file, ProjectMetaSchema);
  if (!parsed.ok) {
    throw new StudioError(
      "ProjectInvalid",
      {
        what: `Project metadata ${file} is invalid.`,
        why: parsed.reason,
        next: `Restore ${PROJECT_FILE} from git history, or fix it by hand.`,
      },
      { path: file },
    );
  }
  return parsed.value;
}

export function loadChangeMeta(root: string, id: string): ChangeMeta {
  const file = path.join(root, changeFile(id));
  if (!existsSync(file)) {
    throw new StudioError("InputInvalid", {
      what: `Change "${id}" does not exist.`,
      why: `There is no ${changeFile(id)}.`,
      next: "Run `swstudio change list` to see the changes.",
    });
  }
  const parsed = readYamlFile(file, ChangeMetaSchema);
  if (!parsed.ok) {
    throw new StudioError("ProjectInvalid", { what: `Change metadata ${file} is invalid.`, why: parsed.reason, next: `Restore ${changeFile(id)} from git history.` }, { path: file });
  }
  return parsed.value;
}

/** Ids of the changes recorded in this checkout, oldest first. */
export function listChangeIds(root: string): string[] {
  const dir = path.join(root, CHANGES_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(path.join(dir, e.name, "change.yaml")))
    .map((e) => e.name)
    .sort();
}

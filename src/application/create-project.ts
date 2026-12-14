import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import path from "node:path";

import { assertProjectsRootExists } from "../core/config/index.js";
import { StudioError } from "../core/errors/index.js";
import { resolveInside } from "../core/fs/safe-path.js";
import { toYaml } from "../core/fs/yaml.js";
import { appendHistory } from "../core/history/index.js";
import { HISTORY_FILE, PROJECT_FILE, slugify, STUDIO_DIR, workflowKey, type ProjectMeta } from "../core/project/index.js";
import { initialState, saveState } from "../core/state/index.js";
import { computeStatus, type ProjectStatus } from "../core/status/index.js";
import { templateDir } from "../core/workflow/validate.js";
import { loadEnvironment, STUDIO_VERSION, type AppContext } from "./environment.js";
import { ENV_EXAMPLE } from "./claude-assets.js";
import { writeClaudeLayer } from "./claude-config.js";
import { BRANCH_PREFIX } from "./git.js";
import { ensureGitignore, writeStatusDocument } from "./open-project.js";
import { chooseWorkflow } from "./workflows.js";

/** Branch of the first commit; the Human merges `swstudio/…` branches into it. */
const BASE_BRANCH = "main";

export interface CreateProjectInput {
  /** `id@version`, or a bare id when exactly one version is installed. */
  workflow: string;
  name: string;
  /** Bootstrap input values keyed by input id. */
  inputs: Record<string, string>;
}

export interface CreateProjectResult {
  root: string;
  status: ProjectStatus;
  warnings: string[];
}

function inputError(what: string, why: string, next: string): StudioError {
  return new StudioError("InputInvalid", { what, why, next });
}

export function createProject(ctx: AppContext, input: CreateProjectInput): CreateProjectResult {
  const { config, registry } = loadEnvironment(ctx);
  const workflow = chooseWorkflow(registry, input.workflow);
  if (workflow.kind === "change") {
    throw new StudioError("InputInvalid", {
      what: `${workflowKey(workflow)} runs changes of a released product; it cannot start a project.`,
      why: "Change workflows are bound by `swstudio change new` inside a project.",
      next: "Create the project with a product workflow (e.g. software@2.0.0).",
    });
  }

  const name = input.name.trim();
  const slug = slugify(name);
  if (!slug) throw inputError(`Project name "${input.name}" is not usable.`, "It contains no letters or digits to build a folder name from.", "Choose a name with letters or digits, e.g. \"Cafe Spot\".");

  const declared = new Map(workflow.bootstrap.inputs.map((i) => [i.id, i]));
  const unknown = Object.keys(input.inputs).filter((id) => !declared.has(id));
  if (unknown.length) {
    throw inputError(`Unknown bootstrap input(s): ${unknown.join(", ")}.`, `${workflowKey(workflow)} declares: ${[...declared.keys()].join(", ") || "none"}.`, "Remove or rename the --input values.");
  }
  const missing = workflow.bootstrap.inputs.filter((i) => i.required && !input.inputs[i.id]?.trim());
  if (missing.length) {
    throw inputError(
      `Missing required input(s): ${missing.map((i) => i.id).join(", ")}.`,
      missing.map((i) => `${i.id}: ${i.label}`).join("; "),
      `Pass ${missing.map((i) => `--input ${i.id}="..."`).join(" ")}, or run interactively.`,
    );
  }

  assertProjectsRootExists(config);
  const destination = resolveInside(config.projectsRoot, slug);
  if (existsSync(destination)) {
    throw new StudioError(
      "ProjectAlreadyExists",
      { what: `A project already exists at ${destination}.`, why: "The studio never overwrites existing projects.", next: "Choose another name, or work in the existing project." },
      { path: destination },
    );
  }

  // Build in a staging directory next to the destination, then rename: no partial projects on failure.
  const staging = resolveInside(config.projectsRoot, `.swstudio-new-${slug}-${process.pid}`);
  try {
    const template = templateDir(workflow.dir);
    if (template) cpSync(template, staging, { recursive: true });
    mkdirSync(path.join(staging, STUDIO_DIR), { recursive: true });

    const meta: ProjectMeta = {
      schema_version: 1,
      project: { id: slug, name },
      workflow: { id: workflow.id, version: workflow.version },
      studio: { created_with: STUDIO_VERSION },
    };
    writeFileSync(path.join(staging, PROJECT_FILE), toYaml(meta));
    const state = initialState(workflow);
    saveState(staging, { ...state, host: hostname() });
    writeFileSync(path.join(staging, HISTORY_FILE), "");
    ensureGitignore(staging);
    // Claude layer (P1, D-062) and secrets hygiene go into the first commit.
    writeClaudeLayer(staging);
    if (!existsSync(path.join(staging, ".env.example"))) writeFileSync(path.join(staging, ".env.example"), ENV_EXAMPLE);
    appendHistory(staging, [
      { event: "PROJECT_CREATED", workflow: workflowKey(workflow), project: slug },
      { event: "STAGE_ENTERED", stage: state.current_stage },
    ]);

    // Inputs sharing an artifact are written to one file: a "## <label>" section per answered input.
    // A lone input keeps its raw value. Unanswered optional inputs are left out.
    const byArtifact = new Map<string, typeof workflow.bootstrap.inputs>();
    for (const b of workflow.bootstrap.inputs) byArtifact.set(b.artifact, [...(byArtifact.get(b.artifact) ?? []), b]);
    for (const [artifact, group] of byArtifact) {
      const answered = group.flatMap((b) => {
        const value = input.inputs[b.id]?.trim();
        return value ? [{ label: b.label, value }] : [];
      });
      if (answered.length === 0) continue;
      const content =
        group.length === 1 ? `${answered[0]!.value}\n` : answered.map((a) => `## ${a.label}\n\n${a.value}\n`).join("\n");
      const file = resolveInside(staging, artifact);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, content);
    }

    if (existsSync(destination)) throw new Error(`destination appeared during creation: ${destination}`);
    renameSync(staging, destination);
    const status = computeStatus(destination, meta, workflow, state);
    writeStatusDocument(destination, status);

    const warnings: string[] = [];
    const git = (...args: string[]) => execFileSync("git", args, { cwd: destination, env: ctx.env as NodeJS.ProcessEnv, stdio: "ignore" });
    try {
      git("init", "-q", "-b", BASE_BRANCH);
    } catch (error) {
      warnings.push(`git init failed (${error instanceof Error ? error.message : String(error)}); the project was created without a git repository.`);
      return { root: destination, status, warnings };
    }
    // The base branch gets the first commit only; stages commit on the working branch (D-048).
    try {
      git("add", "-A");
      git("commit", "-q", "-m", "swstudio: create project");
      git("checkout", "-q", "-b", `${BRANCH_PREFIX}product`);
    } catch (error) {
      warnings.push(`The first git commit failed (${error instanceof Error ? error.message : String(error)}); set user.name and user.email, then commit and run \`git checkout -b ${BRANCH_PREFIX}product\`.`);
    }
    return { root: destination, status, warnings };
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

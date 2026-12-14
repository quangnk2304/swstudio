import { mkdirSync } from "node:fs";
import path from "node:path";
import { stringify } from "yaml";
import { cli, type CliResult } from "./cli.js";
import { tempDir, writeFile } from "./tmp.js";
import { FIXTURE_WORKFLOWS } from "./workflows.js";

export interface Studio {
  home: string;
  projectsRoot: string;
  env: Record<string, string | undefined>;
  /** Run the CLI from `cwd` (default: projects root). */
  run: (
    argv: string[],
    options?: { cwd?: string; answers?: string[]; copied?: string[]; copyFails?: boolean; stdin?: string; env?: Record<string, string> },
  ) => Promise<CliResult>;
  project: (slug: string) => string;
}

/** A sandboxed studio: own config (via SWSTUDIO_CONFIG), projects root and workflow roots. */
export function studio(workflowRoots: string[] = [FIXTURE_WORKFLOWS]): Studio {
  const home = tempDir("swstudio home ");
  const projectsRoot = path.join(home, "Projects");
  mkdirSync(projectsRoot);
  const configPath = writeFile(home, "config.yaml", stringify({ projects_root: projectsRoot, workflow_roots: workflowRoots }));
  // Git identity so stage commits work in a HOME without a git config.
  const who = { GIT_AUTHOR_NAME: "Test", GIT_AUTHOR_EMAIL: "test@example.com", GIT_COMMITTER_NAME: "Test", GIT_COMMITTER_EMAIL: "test@example.com" };
  const env = { SWSTUDIO_CONFIG: configPath, PATH: process.env["PATH"], HOME: home, ...who };
  return {
    home,
    projectsRoot,
    env,
    run: (argv, options = {}) =>
      cli(argv, { cwd: options.cwd ?? projectsRoot, env: { ...env, ...options.env }, answers: options.answers, copied: options.copied, copyFails: options.copyFails, stdin: options.stdin }),
    project: (slug) => path.join(projectsRoot, slug),
  };
}

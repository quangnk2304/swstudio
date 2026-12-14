import type { Command } from "commander";
import { parseDesignProvider, parseLanguage, setDesignProvider, setLanguage, setLocalModelSetting, StudioError } from "../../application/index.js";
import type { CliRun } from "../program.js";

export function registerConfig(program: Command, run: CliRun): void {
  const config = program.command("config").description("Change studio settings");
  config
    .command("set")
    .argument("<key>", "setting to change (language, design-provider, local-model.<server|model|url|context|browser>)")
    .argument("<value>", 'new value (language: en or vi; design-provider: one the workflow declares, e.g. claude-design, stitch, local-model, manual; local-model.*: a path, URL or number, "" to remove)')
    .option("--project", "set it for the current project only")
    .description("Set a setting in the user config, or for the current project with --project")
    .action((key: string, value: string, options: { project?: boolean }) => {
      const scope = options.project ? "project" : "global";
      if (key === "language") {
        const result = setLanguage(run.io, parseLanguage(value), scope);
        run.io.out(`language = ${result.language} (${result.scope}, ${result.path}). Takes effect from the next run.\n`);
      } else if (key === "design-provider") {
        const result = setDesignProvider(run.io, parseDesignProvider(value), scope);
        run.io.out(`design-provider = ${result.designProvider} (${result.scope}, ${result.path}). Takes effect from the next run.\n`);
      } else if (key.startsWith("local-model.")) {
        if (options.project) throw new StudioError("InputInvalid", { what: "local-model settings are per machine.", why: "They hold paths on this computer, so they live in the user config, never in a project.", next: "Run it without --project." });
        const result = setLocalModelSetting(run.io, key.slice("local-model.".length), value);
        run.io.out(`${key} = ${result.value ?? "(removed)"} (global, ${result.path}).\n`);
      } else {
        throw new StudioError("InputInvalid", {
          what: `Unknown setting "${key}".`,
          why: "Supported settings: language, design-provider, local-model.<server|model|url|context|browser>.",
          next: "Run `swstudio config set language <en|vi>` or `swstudio config set design-provider <provider> --project`.",
        });
      }
    });
}

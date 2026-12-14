import type { Command } from "commander";
import { distributeBuild, generateProjectCi, prepareRelease, type Bump } from "../../application/index.js";
import type { CliRun } from "../program.js";

/** Release and project CI (UPGRADE_PLAN P5, D-097). */
export function registerRelease(program: Command, run: CliRun): void {
  const release = program.command("release").description("Prepare a release (version, changelog) and send a build to testers");
  release
    .command("prepare")
    .option("--bump <kind>", "major, minor or patch (default: from the commits since the last tag)")
    .option("--dry-run", "show the plan without writing")
    .option("--json", "print as JSON")
    .description("Next version and build number in every version file, and a CHANGELOG.md section; commits and submits nothing")
    .action((o: { bump?: string; dryRun?: boolean; json?: boolean }) => {
      if (o.bump && !["major", "minor", "patch"].includes(o.bump)) throw new Error("--bump must be major, minor or patch");
      const p = prepareRelease(run.io, { bump: o.bump as Bump | undefined, apply: !o.dryRun });
      if (o.json) return run.io.out(`${JSON.stringify(p, null, 2)}\n`);
      run.io.out(`${p.from ?? "(none)"} → ${p.to} (${p.bump}, build ${p.build}), ${p.since ? `commits since ${p.since}` : "all commits"}\n${p.applied ? "Written" : "Would write"}: ${p.files.join(", ")}\n\n${p.changelog}${p.applied ? `Review, commit and tag it yourself: git commit -am "release: ${p.to}" && git tag ${p.tag}\n` : ""}`);
    });
  release
    .command("distribute <platform>")
    .description("Run the approved distribute command for a platform (TestFlight, Play internal testing…); the Human's to run")
    .action((platform: string) => {
      const r = distributeBuild(run.io, platform);
      run.io.out(`${r.command} → exit ${r.exitCode}\n${r.tail}\n`);
      if (r.exitCode !== 0) run.exitCode = 1;
    });
  program
    .command("ci")
    .description("The project's continuous integration")
    .command("generate")
    .option("--dry-run", "list the files without writing")
    .description("GitHub Actions from the approved commands: checks per platform, secret and dependency scans, Claude PR review")
    .action((o: { dryRun?: boolean }) => {
      const r = generateProjectCi(run.io, { apply: !o.dryRun });
      for (const f of r.files) run.io.out(`${f.written ? "wrote" : o.dryRun && !f.reason ? "would write" : "skipped"} ${f.path}${f.reason ? ` (${f.reason})` : ""}\n`);
      run.io.out("The review job needs the repository secret CLAUDE_CODE_OAUTH_TOKEN (run `claude setup-token` and add it in GitHub).\n");
    });
}

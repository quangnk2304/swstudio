import { describe, expect, it } from "vitest";
import pkg from "../../package.json" with { type: "json" };
import { StudioError } from "../../src/application/index.js";
import { renderError } from "../../src/cli/render-error.js";
import { cli } from "../helpers/cli.js";

describe("CLI program", () => {
  it("prints help with exit code 0", async () => {
    const result = await cli(["--help"], { cwd: "/" });
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Usage: swstudio");
  });

  it("prints the package version", async () => {
    const result = await cli(["--version"], { cwd: "/" });
    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe(pkg.version);
  });

  it("lists the V0.1 commands in help", async () => {
    const { stdout } = await cli(["--help"], { cwd: "/" });
    for (const command of ["new", "status", "next", "approve"]) expect(stdout).toContain(command);
  });

  it("rejects unknown commands with a non-zero exit code", async () => {
    const result = await cli(["nope"], { cwd: "/" });
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain("unknown command");
  });
});

describe("error rendering", () => {
  it("explains what, why and next", () => {
    const error = new StudioError("GateNotPending", {
      what: "No Human Gate is pending.",
      why: "The current stage is not waiting for approval.",
      next: "Run `swstudio status`.",
    });
    expect(error.code).toBe("GateNotPending");
    expect(error.what).toBe("No Human Gate is pending.");
    expect(renderError(error)).toBe(
      "Error [GateNotPending]: No Human Gate is pending.\n" +
        "  Why:  The current stage is not waiting for approval.\n" +
        "  Next: Run `swstudio status`.\n",
    );
  });
});

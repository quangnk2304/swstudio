import { mkdirSync, symlinkSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { engineProblem, listWorkflows, loadRegistry, resolveWorkflow } from "../../src/core/registry/index.js";
import { tempDir, writeFile } from "../helpers/tmp.js";
import { FIXTURE_WORKFLOWS, manifest, REPO_WORKFLOWS, workflowRoot } from "../helpers/workflows.js";

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return "no error";
};

describe("workflow registry", () => {
  it("loads the abc fixture keyed by id@version with stages in chain order", () => {
    const registry = loadRegistry([FIXTURE_WORKFLOWS]);
    const abc = resolveWorkflow(registry, { id: "abc", version: "1.0.0" });
    expect(abc.stages.map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(abc.dir).toBe(path.join(FIXTURE_WORKFLOWS, "abc/1.0.0"));
    expect(registry.diagnostics).toEqual([]);
  });

  it("lists workflows by id, then numeric version", () => {
    const listed = listWorkflows(loadRegistry([REPO_WORKFLOWS]));
    expect(listed.map((w) => `${w.id}@${w.version}`)).toEqual(["software@2.0.0", "software-change@2.0.0", "software-hotfix@2.0.0"]);
  });

  it("takes identity from the manifest, not the folder name", () => {
    const root = workflowRoot({ "whatever/folder": manifest({ id: "real-id", version: "2.0.0" }) });
    expect([...loadRegistry([root]).entries.keys()]).toEqual(["real-id@2.0.0"]);
  });

  it("keeps several versions side by side and resolves exact versions", () => {
    const root = workflowRoot({ "demo/1.0.0": manifest(), "demo/1.1.0": manifest({ version: "1.1.0" }) });
    const registry = loadRegistry([root]);
    expect(listWorkflows(registry).map((w) => w.version)).toEqual(["1.0.0", "1.1.0"]);
    expect(code(() => resolveWorkflow(registry, { id: "demo", version: "2.0.0" }))).toBe("WorkflowVersionUnavailable");
    expect(code(() => resolveWorkflow(registry, { id: "ghost", version: "1.0.0" }))).toBe("WorkflowNotFound");
  });

  it("isolates a malformed manifest without identity", () => {
    const root = workflowRoot({ "broken/1": "id: [\n", "demo/1.0.0": manifest() });
    const registry = loadRegistry([root]);
    expect([...registry.entries.keys()]).toEqual(["demo@1.0.0"]);
    expect(registry.diagnostics).toHaveLength(1);
    expect(registry.diagnostics[0]!.key).toBeUndefined();
  });

  it("records an invalid manifest under its key; resolving it is WorkflowInvalid", () => {
    const root = workflowRoot({ "bad/1.0.0": manifest({ id: "bad", initial_stage: "zero" }), "demo/1.0.0": manifest() });
    const registry = loadRegistry([root]);
    expect(code(() => resolveWorkflow(registry, { id: "bad", version: "1.0.0" }))).toBe("WorkflowInvalid");
    // Only the exact invalid key is blocked; other versions of the id resolve normally.
    expect(code(() => resolveWorkflow(registry, { id: "bad", version: "9.9.9" }))).toBe("WorkflowVersionUnavailable");
    expect(resolveWorkflow(registry, { id: "demo", version: "1.0.0" }).id).toBe("demo");
  });

  it("excludes every manifest of a duplicated key, even when one of them is otherwise invalid", () => {
    const root = workflowRoot({
      "a/x": manifest(),
      "b/y": manifest({ initial_stage: "zero" }),
      "other/1.0.0": manifest({ id: "other" }),
    });
    const registry = loadRegistry([root]);
    expect(registry.entries.has("demo@1.0.0")).toBe(false);
    expect(registry.invalid.get("demo@1.0.0")).toHaveLength(2);
    expect(code(() => resolveWorkflow(registry, { id: "demo", version: "1.0.0" }))).toBe("WorkflowInvalid");
    expect(resolveWorkflow(registry, { id: "other", version: "1.0.0" }).id).toBe("other");
  });

  it("detects duplicates across roots", () => {
    const registry = loadRegistry([workflowRoot({ x: manifest() }), workflowRoot({ y: manifest() })]);
    expect(registry.entries.size).toBe(0);
    expect(registry.invalid.has("demo@1.0.0")).toBe(true);
  });

  it("does not descend into template/ or below a manifest", () => {
    const root = workflowRoot({ "demo/1.0.0": manifest() });
    writeFile(root, "demo/1.0.0/template/workflow.yaml", "id: [\n");
    writeFile(root, "demo/1.0.0/nested/workflow.yaml", "id: [\n");
    expect(loadRegistry([root]).diagnostics).toEqual([]);
  });

  it("rejects templates containing declared outputs, studio files or symlinks", () => {
    const root = workflowRoot({ "demo/1.0.0": manifest() });
    writeFile(root, "demo/1.0.0/template/one.md", "pre-created");
    writeFile(root, "demo/1.0.0/template/AI_STATUS.md", "x");
    mkdirSync(path.join(root, "demo/1.0.0/template/.swstudio"));
    writeFile(root, "demo/1.0.0/template/.swstudio/state.yaml", "x");
    symlinkSync("/etc", path.join(root, "demo/1.0.0/template/link"));
    writeFile(root, "demo/1.0.0/template/.git/config", "[core]\n\tfsmonitor = touch /tmp/pwned\n");
    const problems = loadRegistry([root]).invalid.get("demo@1.0.0")![0]!.problems.join("\n");
    expect(problems).toContain('declared stage output "one.md"');
    expect(problems).toContain('studio-owned file "AI_STATUS.md"');
    expect(problems).toContain('studio-owned file ".swstudio/state.yaml"');
    expect(problems).toContain('symlink "link"');
    expect(problems).toContain('git metadata ".git/config"');
  });

  it("reports missing roots as diagnostics without failing", () => {
    const registry = loadRegistry([path.join(tempDir(), "missing"), FIXTURE_WORKFLOWS]);
    expect(registry.entries.has("abc@1.0.0")).toBe(true);
    expect(registry.diagnostics[0]!.problems[0]).toContain("does not exist");
  });
});

describe("engine compatibility", () => {
  it("isolates a workflow that needs a newer studio, with a clear reason", () => {
    const root = workflowRoot({ "new/1.0.0": manifest({ id: "future", requires: "swstudio >=9.1" }), "ok/1.0.0": manifest({ requires: "swstudio >=0.4" }) });
    const registry = loadRegistry([root], "0.4.0");
    expect([...registry.entries.keys()]).toEqual(["demo@1.0.0"]);
    expect(registry.diagnostics[0]!.problems).toEqual(["requires swstudio >=9.1, but this studio is 0.4.0; upgrade the studio to use this workflow"]);
  });

  it("compares versions numerically", () => {
    expect(engineProblem("swstudio >=0.10", "0.9.0")).not.toBeNull();
    expect(engineProblem("swstudio >=0.4", "0.10.0")).toBeNull();
    expect(engineProblem("swstudio >=1.0.0", "1.0.0")).toBeNull();
    expect(engineProblem(undefined, "0.1.0")).toBeNull();
  });
});

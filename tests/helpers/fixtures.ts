import { loadRegistry, resolveWorkflow } from "../../src/core/registry/index.js";
import type { ProjectMeta } from "../../src/core/project/index.js";
import type { Workflow } from "../../src/core/workflow/schema.js";
import { FIXTURE_WORKFLOWS } from "./workflows.js";

export function abcWorkflow(): Workflow {
  return resolveWorkflow(loadRegistry([FIXTURE_WORKFLOWS]), { id: "abc", version: "1.0.0" });
}

export function abcMeta(): ProjectMeta {
  return {
    schema_version: 1,
    project: { id: "demo", name: "Demo" },
    workflow: { id: "abc", version: "1.0.0" },
    studio: { created_with: "0.1.0" },
  };
}

/** Markdown that passes every software@2.0.0 content rule (Decision summary, REQ/SEC ids, three source links). */
export function validArtifact(title: string): string {
  return `# ${title}\n\n## Decision summary\n\n**Verdict:** go.\n**Needs you:** none.\n\n- Go. Covers REQ-001 and SEC-001.\n\n## Sources\n\n- https://a.example/1\n- https://b.example/2\n- https://c.example/3\n`;
}

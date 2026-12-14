/**
 * The agent team (UPGRADE_PLAN §5, D-069): nine agents, all on the same model (D-044). A workflow stage names
 * its owner with `agent:`; the Claude layer turns each into `.claude/agents/swstudio-<id>.md`.
 */
export const AGENT_IDS = ["researcher", "product", "architect", "designer", "implementer", "reviewer", "qa", "security-auditor", "release-engineer"] as const;
export type AgentId = (typeof AGENT_IDS)[number];
export const AGENT_MODEL = "opus";
export const agentName = (id: AgentId) => `swstudio-${id}`;

/** `*` matches within one path segment, `**` across segments. Patterns and paths are project-relative with `/`. */
export function globMatch(pattern: string, rel: string): boolean {
  const re = pattern
    .split(/(\*\*\/?|\*)/)
    .map((part) => (part === "**/" ? "(?:.*/)?" : part === "**" ? ".*" : part === "*" ? "[^/]*" : part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")))
    .join("");
  return new RegExp(`^${re}$`).test(rel);
}

export interface WriteScope {
  allow: string[];
  /** Exceptions inside `allow`. */
  deny?: string[];
}

export function inScope(scope: WriteScope, rel: string): boolean {
  return scope.allow.some((p) => globMatch(p, rel)) && !(scope.deny ?? []).some((p) => globMatch(p, rel));
}

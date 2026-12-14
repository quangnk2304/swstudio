/** Pure merges for a project's Claude Code config (`claude sync`, D-062). Nothing here touches the file system. */

export const BLOCK_BEGIN = "<!-- SWSTUDIO BEGIN: managed by swstudio, edits inside are overwritten by `swstudio claude sync` -->";
export const BLOCK_END = "<!-- SWSTUDIO END -->";

type Json = Record<string, unknown>;

/** Existing keys first, in their order, then keys only `add` has: re-merging changes nothing. */
const keep = (existing: Json, add: Json): Json => ({ ...existing, ...Object.fromEntries(Object.entries(add).filter(([k]) => !(k in existing))) });
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const union = (a: unknown[], b: unknown[]): unknown[] => {
  const seen = new Set(a.map((x) => JSON.stringify(x)));
  return [...a, ...b.filter((x) => !seen.has(JSON.stringify(x)))];
};

/**
 * `settings.json`: permission arrays are unioned, hook groups are appended per event (identical
 * groups once), every other key keeps the existing value and only missing keys are added.
 */
export function mergeSettings(existing: Json, add: Json): Json {
  const out: Json = keep(existing, add);
  const ep = isObject(existing["permissions"]) ? existing["permissions"] : {};
  const ap = isObject(add["permissions"]) ? add["permissions"] : {};
  if (Object.keys(ep).length || Object.keys(ap).length) {
    const permissions: Json = keep(ep, ap);
    for (const key of ["allow", "ask", "deny", "additionalDirectories"]) {
      const a = Array.isArray(ep[key]) ? ep[key] : [];
      const b = Array.isArray(ap[key]) ? ap[key] : [];
      if (a.length || b.length) permissions[key] = union(a, b);
    }
    out["permissions"] = permissions;
  }
  const eh = isObject(existing["hooks"]) ? existing["hooks"] : {};
  const ah = isObject(add["hooks"]) ? add["hooks"] : {};
  if (Object.keys(eh).length || Object.keys(ah).length) {
    const hooks: Json = { ...eh };
    for (const [event, groups] of Object.entries(ah)) {
      hooks[event] = union(Array.isArray(eh[event]) ? eh[event] : [], Array.isArray(groups) ? groups : []);
    }
    out["hooks"] = hooks;
  }
  return out;
}

/** `.mcp.json`: servers are added by name; an existing server of the same name is never replaced. */
export function mergeMcp(existing: Json, add: Json): Json {
  const es = isObject(existing["mcpServers"]) ? existing["mcpServers"] : {};
  const as = isObject(add["mcpServers"]) ? add["mcpServers"] : {};
  return { ...keep(existing, add), mcpServers: keep(es, as) };
}

/**
 * `CLAUDE.md`: the studio block is replaced in place (or put first); text outside it is the project's
 * and kept. `extra` (a starter's CLAUDE.md) is appended once, unless already present.
 */
export function mergeClaudeMd(existing: string, block: string, extra = ""): string {
  const managed = `${BLOCK_BEGIN}\n${block.trimEnd()}\n${BLOCK_END}`;
  const start = existing.indexOf(BLOCK_BEGIN);
  const end = existing.indexOf(BLOCK_END, start);
  let text =
    start >= 0 && end > start
      ? existing.slice(0, start) + managed + existing.slice(end + BLOCK_END.length)
      : existing.trim()
        ? `${managed}\n\n${existing}`
        : `${managed}\n`;
  const add = extra.trim();
  if (add && !text.includes(add)) text = `${text.trimEnd()}\n\n${add}\n`;
  return text.endsWith("\n") ? text : `${text}\n`;
}

const without = (a: unknown[], b: unknown[]): unknown[] => {
  const drop = new Set(b.map((x) => JSON.stringify(x)));
  return a.filter((x) => !drop.has(JSON.stringify(x)));
};

/**
 * Reverse of `mergeSettings` for `eject` (P2c): removes the permission entries and hook groups the studio adds,
 * and its top-level keys while they still hold the studio's value. Everything the project added stays.
 */
export function removeSettings(existing: Json, studio: Json): Json {
  const out: Json = { ...existing };
  for (const [key, value] of Object.entries(studio)) {
    if (key !== "permissions" && key !== "hooks" && JSON.stringify(out[key]) === JSON.stringify(value)) delete out[key];
  }
  const ep = isObject(existing["permissions"]) ? existing["permissions"] : null;
  const sp = isObject(studio["permissions"]) ? studio["permissions"] : {};
  if (ep) {
    const permissions: Json = { ...ep };
    for (const [key, value] of Object.entries(sp)) {
      if (Array.isArray(value) && Array.isArray(ep[key])) {
        const kept = without(ep[key], value);
        if (kept.length) permissions[key] = kept;
        else delete permissions[key];
      } else if (JSON.stringify(ep[key]) === JSON.stringify(value)) delete permissions[key];
    }
    if (Object.keys(permissions).length) out["permissions"] = permissions;
    else delete out["permissions"];
  }
  const eh = isObject(existing["hooks"]) ? existing["hooks"] : null;
  const sh = isObject(studio["hooks"]) ? studio["hooks"] : {};
  if (eh) {
    const hooks: Json = {};
    for (const [event, groups] of Object.entries(eh)) {
      const kept = Array.isArray(groups) ? without(groups, Array.isArray(sh[event]) ? sh[event] : []) : groups;
      if (!Array.isArray(kept) || kept.length) hooks[event] = kept;
    }
    if (Object.keys(hooks).length) out["hooks"] = hooks;
    else delete out["hooks"];
  }
  return out;
}

/** Reverse of `mergeMcp`: removes servers the studio adds while they still have the studio's definition. */
export function removeMcp(existing: Json, studio: Json): Json {
  const es = isObject(existing["mcpServers"]) ? existing["mcpServers"] : {};
  const ss = isObject(studio["mcpServers"]) ? studio["mcpServers"] : {};
  const servers = Object.fromEntries(Object.entries(es).filter(([name, def]) => JSON.stringify(def) !== JSON.stringify(ss[name])));
  return { ...existing, mcpServers: servers };
}

/** Reverse of `mergeClaudeMd`: the text without the studio block (and the blank line after it). */
export function removeClaudeBlock(existing: string): string {
  const start = existing.indexOf(BLOCK_BEGIN);
  const end = existing.indexOf(BLOCK_END, start);
  if (start < 0 || end < start) return existing;
  const rest = `${existing.slice(0, start)}${existing.slice(end + BLOCK_END.length).replace(/^\n+/, "")}`;
  return rest.trim() ? rest : "";
}

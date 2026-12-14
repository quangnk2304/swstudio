/**
 * Release preparation (UPGRADE_PLAN P5, D-097): the next version, the version lines of each stack's files, and the
 * changelog from conventional commits. Pure: the application layer reads and writes the files and runs git.
 */

export type Bump = "major" | "minor" | "patch";

/** `1.2.3` → the next version; a missing or odd version starts at 0.1.0. */
export function nextVersion(current: string | null, bump: Bump): string {
  const m = current ? /^(\d+)\.(\d+)\.(\d+)/.exec(current) : null;
  if (!m) return "0.1.0";
  const [ma, mi, pa] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return bump === "major" ? `${ma + 1}.0.0` : bump === "minor" ? `${ma}.${mi + 1}.0` : `${ma}.${mi}.${pa + 1}`;
}

/** A file that holds the app's version, how to read it and how to write the next one with a build number. */
export interface VersionFile {
  kind: "pubspec" | "xcconfig" | "package.json";
  read(text: string): { version: string | null; build: number | null };
  write(text: string, version: string, build: number): string;
}

export const VERSION_FILES: Record<VersionFile["kind"], VersionFile> = {
  // Flutter: `version: 1.2.3+45` (build after the +)
  pubspec: {
    kind: "pubspec",
    read: (t) => { const m = /^version:\s*([0-9.]+)(?:\+(\d+))?\s*$/m.exec(t); return { version: m?.[1] ?? null, build: m?.[2] ? Number(m[2]) : null }; },
    write: (t, v, b) => (/^version:.*$/m.test(t) ? t.replace(/^version:.*$/m, `version: ${v}+${b}`) : `${t.trimEnd()}\nversion: ${v}+${b}\n`),
  },
  // iOS: MARKETING_VERSION and CURRENT_PROJECT_VERSION in an .xcconfig
  xcconfig: {
    kind: "xcconfig",
    read: (t) => ({ version: /^\s*MARKETING_VERSION\s*=\s*([0-9.]+)/m.exec(t)?.[1] ?? null, build: Number(/^\s*CURRENT_PROJECT_VERSION\s*=\s*(\d+)/m.exec(t)?.[1] ?? NaN) || null }),
    write: (t, v, b) => t.replace(/^(\s*MARKETING_VERSION\s*=\s*).*$/m, `$1${v}`).replace(/^(\s*CURRENT_PROJECT_VERSION\s*=\s*).*$/m, `$1${b}`),
  },
  // web: package.json "version" (no build number)
  "package.json": {
    kind: "package.json",
    read: (t) => ({ version: /"version"\s*:\s*"([^"]+)"/.exec(t)?.[1] ?? null, build: null }),
    write: (t, v) => t.replace(/("version"\s*:\s*")[^"]+(")/, `$1${v}$2`),
  },
};

/** What a conventional commit subject says: `feat(scope)!: text` → { type: "feat", breaking: true, text }. */
export function parseCommit(subject: string): { type: string; breaking: boolean; text: string } {
  const m = /^(\w+)(?:\([^)]*\))?(!)?:\s*(.+)$/.exec(subject.trim());
  return m ? { type: m[1]!.toLowerCase(), breaking: Boolean(m[2]), text: m[3]! } : { type: "other", breaking: false, text: subject.trim() };
}

/** The bump the commits ask for: a breaking change → major, a feat → minor, else patch. */
export function bumpOf(subjects: string[]): Bump {
  const c = subjects.map(parseCommit);
  return c.some((x) => x.breaking) ? "major" : c.some((x) => x.type === "feat") ? "minor" : "patch";
}

/** A changelog section: breaking changes, features, fixes, then the rest; merge commits and chores left out. */
export function changelogSection(version: string, date: string, subjects: string[]): string {
  const c = subjects.filter((s) => !/^Merge /.test(s)).map(parseCommit).filter((x) => !["chore", "ci", "build", "style"].includes(x.type));
  const group = (title: string, pick: (x: ReturnType<typeof parseCommit>) => boolean) => {
    const items = c.filter(pick);
    return items.length ? `### ${title}\n\n${items.map((x) => `- ${x.text}`).join("\n")}\n\n` : "";
  };
  const body = group("Breaking changes", (x) => x.breaking) + group("Features", (x) => !x.breaking && x.type === "feat") + group("Fixes", (x) => !x.breaking && x.type === "fix")
    + group("Other changes", (x) => !x.breaking && x.type !== "feat" && x.type !== "fix");
  return `## ${version} (${date})\n\n${body || "No user-facing changes.\n\n"}`;
}

/** Inserts the section at the top of a changelog (after its title), or starts one. */
export function prependChangelog(existing: string | null, section: string): string {
  if (!existing || !existing.trim()) return `# Changelog\n\n${section}`;
  const m = /^# .*\n+/.exec(existing);
  return m ? `${m[0]}${section}${existing.slice(m[0].length)}` : `${section}${existing}`;
}

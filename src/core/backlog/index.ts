/**
 * The change backlog (UPGRADE_PLAN P2c, D-101): `docs/changes/backlog.md`, an ordered list the Human keeps. The top item
 * starts next; post-launch review, crash reports and analytics may propose items, nothing starts until the Human does.
 */

export const BACKLOG_FILE = "docs/changes/backlog.md";

export interface BacklogItem {
  title: string;
  /** Change profile: feature, small or hotfix. */
  profile: string;
  note?: string;
}

const ITEM = /^\s*(?:\d+\.|[-*])\s+\[([a-z-]+)\]\s+(.+?)\s*$/;

/** Reads `1. [feature] Title — note` (or `- [small] Title`) lines; other lines are ignored. */
export function parseBacklog(text: string): BacklogItem[] {
  return text.split("\n").flatMap((line) => {
    const m = ITEM.exec(line);
    if (!m) return [];
    const [title, note] = m[2]!.split(/\s+—\s+/, 2);
    return [{ profile: m[1]!, title: title!.trim(), ...(note ? { note: note.trim() } : {}) }];
  });
}

const itemLines = (items: BacklogItem[]) => items.map((x, i) => `${i + 1}. [${x.profile}] ${x.title}${x.note ? ` — ${x.note}` : ""}`);

/**
 * The backlog file with `items` in place of its item lines. Every other line of `previous` (headings, notes, lines in
 * another shape) is kept where it was, so rewriting the order never loses what a person or an agent wrote there.
 */
export function updateBacklog(previous: string | null, items: BacklogItem[]): string {
  if (previous === null) return formatBacklog(items);
  const lines = previous.replace(/\n+$/, "").split("\n");
  const first = lines.findIndex((l) => ITEM.test(l));
  const rest = lines.filter((l) => !ITEM.test(l));
  // the first item line has only other lines before it, so its index is also its place among them
  if (first === -1 && items.length && rest.at(-1)?.trim()) rest.push("");
  rest.splice(first === -1 ? rest.length : first, 0, ...itemLines(items));
  return `${rest.join("\n")}\n`;
}

export function formatBacklog(items: BacklogItem[]): string {
  const lines = itemLines(items);
  return `# Change backlog\n\nThe Human orders this list; the top item starts next (\`swstudio change new\` without a title).\n\n${lines.join("\n")}${lines.length ? "\n" : ""}`;
}

/** Moves the item at 1-based `from` to 1-based `to`; out-of-range positions are clamped. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const list = [...items];
  const f = Math.min(Math.max(from, 1), list.length) - 1, t = Math.min(Math.max(to, 1), list.length) - 1;
  const [item] = list.splice(f, 1);
  if (item !== undefined) list.splice(t, 0, item);
  return list;
}

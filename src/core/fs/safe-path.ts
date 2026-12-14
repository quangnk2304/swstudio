import { lstatSync, realpathSync } from "node:fs";
import path from "node:path";
import { StudioError } from "../errors/index.js";

function unsafe(input: string, why: string): StudioError {
  return new StudioError(
    "UnsafePath",
    {
      what: `Path "${input}" is not allowed.`,
      why,
      next: "Use a relative path that stays inside the project, without `..`, absolute prefixes or symlinks pointing outside.",
    },
    { path: input },
  );
}

/** Returns the reason a relative artifact path is unsafe, or null. Pure. */
export function unsafePathReason(input: string): string | null {
  if (input.length === 0) return "The path is empty.";
  if (input.includes("\0")) return "The path contains a NUL byte.";
  if (input.includes("\\")) return "Backslashes are not allowed; use forward slashes.";
  if (path.posix.isAbsolute(input) || /^[A-Za-z]:/.test(input)) return "Absolute paths are not allowed.";
  const segments = input.split("/");
  if (segments.includes("..")) return "Parent-directory segments (`..`) are not allowed.";
  if (segments.some((s) => s === "")) return "Empty path segments are not allowed.";
  return null;
}

/** Validates and normalizes a relative path (posix form). Throws UnsafePath. */
export function assertSafeRelativePath(input: string): string {
  const reason = unsafePathReason(input);
  if (reason) throw unsafe(input, reason);
  return path.posix.normalize(input);
}

export function isWithin(parent: string, child: string): boolean {
  const rel = path.relative(parent, child);
  return rel === "" || (rel.split(path.sep)[0] !== ".." && !path.isAbsolute(rel));
}

function lexists(p: string): boolean {
  try {
    lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves `rel` inside `root`, rejecting traversal and symlink escapes.
 * The nearest existing ancestor (or the path itself) must resolve inside the real root.
 */
export function resolveInside(root: string, rel: string): string {
  const clean = assertSafeRelativePath(rel);
  const absolute = path.join(root, clean);
  const realRoot = realpathSync(root);
  let probe = absolute;
  while (!lexists(probe)) probe = path.dirname(probe);
  let real: string;
  try {
    real = realpathSync(probe);
  } catch {
    throw unsafe(rel, "The path goes through a broken symlink.");
  }
  if (!isWithin(realRoot, real)) throw unsafe(rel, "The path resolves outside its root (symlink escape).");
  return absolute;
}

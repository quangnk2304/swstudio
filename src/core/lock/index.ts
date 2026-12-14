import { closeSync, openSync, readFileSync, unlinkSync, writeSync } from "node:fs";
import path from "node:path";
import { StudioError } from "../errors/index.js";
import { STUDIO_DIR } from "../project/index.js";

export const LOCK_FILE = `${STUDIO_DIR}/lock`;

export interface LockInfo {
  pid: number;
  host: string;
  command: string;
  started_at: string;
}

export interface Lock {
  release: () => void;
  /** A lock left by a dead process on this host, taken over by this one. */
  recovered: LockInfo | null;
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as { code?: string }).code === "EPERM";
  }
}

function readLock(file: string): LockInfo | null {
  try {
    const info = JSON.parse(readFileSync(file, "utf8")) as LockInfo;
    return typeof info.pid === "number" && typeof info.host === "string" ? info : null;
  } catch {
    return null;
  }
}

/** Takes `.swstudio/lock` for one state-changing command (O_EXCL create). A second command gets ProjectBusy instead of a lost write. */
export function acquireLock(root: string, command: string, host: string): Lock {
  const file = path.join(root, LOCK_FILE);
  let recovered: LockInfo | null = null;
  for (;;) {
    let fd: number;
    try {
      fd = openSync(file, "wx");
    } catch (error) {
      if ((error as { code?: string }).code !== "EEXIST") throw error;
      const holder = readLock(file);
      // Only a lock from this host can be proven stale; a dead holder is taken over once.
      if (holder && holder.host === host && !alive(holder.pid) && !recovered) {
        recovered = holder;
        unlinkSync(file);
        continue;
      }
      throw new StudioError(
        "ProjectBusy",
        {
          what: "The project is busy.",
          why: holder
            ? `\`swstudio ${holder.command}\` (pid ${holder.pid} on ${holder.host}) has held ${LOCK_FILE} since ${holder.started_at}.`
            : `${LOCK_FILE} exists but cannot be read.`,
          next: `Wait for that command to finish and try again. If no studio command is running${holder && holder.host !== host ? ` on ${holder.host}` : ""}, delete ${LOCK_FILE}.`,
        },
        { path: file },
      );
    }
    const info: LockInfo = { pid: process.pid, host, command, started_at: new Date().toISOString() };
    writeSync(fd, `${JSON.stringify(info)}\n`);
    closeSync(fd);
    return {
      recovered,
      release: () => {
        if (readLock(file)?.pid === process.pid) unlinkSync(file);
      },
    };
  }
}

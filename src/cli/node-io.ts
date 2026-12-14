import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import select from "@inquirer/select";
import type { CliIO } from "./io.js";

const CLIPBOARD_COMMANDS: Record<string, [string, string[]][]> = {
  darwin: [["pbcopy", []]],
  win32: [["clip", []]],
  linux: [
    ["wl-copy", []],
    ["xclip", ["-selection", "clipboard"]],
    ["xsel", ["--clipboard", "--input"]],
  ],
};

function openInBrowser(url: string): void {
  const [cmd, args] =
    process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  spawn(cmd, args as string[], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}

function copyToClipboard(text: string): void {
  for (const [cmd, args] of CLIPBOARD_COMMANDS[process.platform] ?? []) {
    const result = spawnSync(cmd, args, { input: text });
    if (!result.error && result.status === 0) return;
  }
  throw new Error(`no working clipboard command found for platform "${process.platform}"`);
}

async function readAll(stream: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks).toString("utf8");
}

export function nodeIO(): CliIO {
  return {
    cwd: process.cwd(),
    env: process.env,
    out: (text) => process.stdout.write(text),
    err: (text) => process.stderr.write(text),
    ask: process.stdin.isTTY
      ? async (question) => {
          const rl = createInterface({ input: process.stdin, output: process.stdout });
          try {
            return await rl.question(question);
          } finally {
            rl.close();
          }
        }
      : undefined,
    select: process.stdin.isTTY ? (message, choices) => select({ message, choices }) : undefined,
    copy: copyToClipboard,
    openUrl: openInBrowser,
    readStdin: process.stdin.isTTY ? undefined : () => readAll(process.stdin),
    exec: (command, args, cwd) => {
      const result = spawnSync(command, args, { cwd, stdio: "inherit" });
      if (result.error) throw result.error;
      return result.status ?? 1;
    },
  };
}

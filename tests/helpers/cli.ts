import type { CliIO } from "../../src/cli/io.js";
import { runCli } from "../../src/cli/run.js";

export interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface FakeIOOptions {
  cwd: string;
  env?: Record<string, string | undefined>;
  answers?: string[];
  copied?: string[];
  /** Simulate a machine without a working clipboard command. */
  copyFails?: boolean;
  /** Piped stdin (hook input). */
  stdin?: string;
}

export async function cli(argv: string[], options: FakeIOOptions): Promise<CliResult> {
  let stdout = "";
  let stderr = "";
  const answers = options.answers ? [...options.answers] : undefined;
  const io: CliIO = {
    cwd: options.cwd,
    env: options.env ?? {},
    out: (text) => {
      stdout += text;
    },
    err: (text) => {
      stderr += text;
    },
    ask: answers ? async () => answers.shift() ?? "" : undefined,
    // Fake arrow-key select: the next answer is a 1-based position or a value.
    select: answers
      ? async (_message, choices) => {
          const answer = answers.shift() ?? "";
          return choices[Number(answer) - 1]?.value ?? answer;
        }
      : undefined,
    readStdin: options.stdin === undefined ? undefined : async () => options.stdin!,
    copy: (text) => {
      if (options.copyFails) throw new Error("no working clipboard command found");
      options.copied?.push(text);
    },
  };
  const code = await runCli(argv, io);
  return { code, stdout, stderr };
}

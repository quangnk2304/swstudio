/** Terminal I/O injected into the CLI so tests can run it in-process. */
export interface CliIO {
  cwd: string;
  env: Record<string, string | undefined>;
  /** Set by the global `--product` option: project commands act on the product, not the active change. */
  line?: string;
  out: (text: string) => void;
  err: (text: string) => void;
  /** Interactive question; undefined when stdin is not a TTY. */
  ask?: (question: string) => Promise<string>;
  /** Arrow-key choice, resolves to the chosen value; undefined when stdin is not a TTY. */
  select?: (message: string, choices: { name: string; value: string }[]) => Promise<string>;
  /** Copy text to the system clipboard. */
  copy?: (text: string) => void;
  /** Open a URL in the default browser (best effort). */
  openUrl?: (url: string) => void;
  /** All of stdin (hook input); undefined when there is none to read. */
  readStdin?: () => Promise<string>;
  /** Run an interactive program in `cwd` with the terminal attached; resolves to its exit code. */
  exec?: (command: string, args: string[], cwd: string) => number;
}

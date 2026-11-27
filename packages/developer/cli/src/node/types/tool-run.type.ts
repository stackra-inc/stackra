/**
 * Stackra file contract:
 * Purpose: `ToolRun`, the one process a tool command starts: the program, its arguments, the directory it runs in, the
 *          variables it adds to the environment, its deadline, the name the CLI's own messages give it, the filter its
 *          output lines pass through, a tee that gets a copy of what it prints, and whether it draws an interactive
 *          screen on the terminal.
 * Boundary: type only; `resolveTool` builds it and `runProcess` starts it without a shell.
 * Runtime: node
 * Governing contract: ADR 0295 (decision 5: tools read the configs gen writes into `.stackra/`); plan item A48
 *                     (2026-12-04 amendment: the CLI's text never names the service runtime's vendor).
 */
import type { ToolOutputFilter } from "#node/types/tool-output-filter.type";

/** One tool process. */
export type ToolRun = {
  /** The program, found on `PATH` or in a `node_modules/.bin` above `cwd`. */
  readonly command: string;

  /** Its arguments; never parsed by a shell. */
  readonly args: readonly string[];

  /** The absolute directory it runs in. */
  readonly cwd: string;

  /** Variables added to the inherited environment (`STACKRA_DEV_SURFACE` for a local shell). */
  readonly env?: Readonly<Record<string, string>>;

  /** How long it may run before it is stopped and answers 124; no limit when omitted. */
  readonly timeoutMs?: number;

  /**
   * The last folder whose `node_modules/.bin` goes on `PATH` (the workspace root, for a task); every folder up to the
   * file-system root when omitted. A task's tools then never come from a folder above the app.
   */
  readonly binsUpTo?: string;

  /**
   * The name the CLI's own messages give the program ("cannot start …", "… gave no answer"), such as `the service
   * runtime`; the command itself when omitted. A label also keeps the program's name out of the spawn error it prints.
   */
  readonly label?: string;

  /**
   * Makes the filter for one stream of this run. With a filter, standard output and error are piped through it line
   * by line even when the io inherits the terminal (standard input stays the terminal's); without one, nothing
   * changes. `stackra dev --verbose` drops it, so the raw output shows.
   */
  readonly filter?: () => ToolOutputFilter;

  /**
   * Gets a copy of every chunk the process prints, by stream (`stackra dev`'s dev log, STA-2889). With a tee the
   * output is piped even when the io inherits the terminal, and still reaches the io.
   */
  readonly tee?: (stream: "stdout" | "stderr", text: string) => void;

  /**
   * The tool draws an interactive screen when its stdout is a terminal (`expo start`: the QR code and the key menu;
   * `wrangler dev`: its hotkeys). With a tee and an io that inherits the terminal, its stdout stays the terminal and
   * only its stderr is piped and teed.
   */
  readonly screen?: boolean;
};

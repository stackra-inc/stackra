/**
 * Stackra file contract:
 * Purpose: `LiveDevSessionDeps`, the machine inputs `liveDevSession` reads: the session record, whether a process is
 *          alive, its command line and its working folder. A test replaces each, so no file or process of the machine
 *          is read.
 * Boundary: types only; the function in `live-dev-session.function.ts` takes them.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3299 (re-review N1).
 */

/** The machine's inputs, each defaulting to the real one. */
export type LiveDevSessionDeps = {
  /** The raw record in the member's `.stackra/dev-session.json`, or undefined without one. */
  readonly read?: (cwd: string) => unknown;
  /** Whether process `pid` is alive (`process.kill(pid, 0)`). */
  readonly alive?: (pid: number) => boolean;
  /** Process `pid`'s command line (`processCommand`). */
  readonly command?: (pid: number) => string | undefined;
  /** Process `pid`'s resolved working folder (`processCwd`). */
  readonly folder?: (pid: number) => string | undefined;
};

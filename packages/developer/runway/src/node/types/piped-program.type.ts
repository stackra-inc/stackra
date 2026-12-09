/**
 * Stackra file contract:
 * Purpose: `PipedProgram`, one side of `pipePrograms`: the program, its arguments, the folder it runs in and the
 *          variables added to the inherited environment.
 * Boundary: type only; no value of a secret is ever an argument or a variable here (ADR 0173).
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3); ADR 0173; STA-3273.
 */

/** One program of a pipe. */
export type PipedProgram = {
  /** The program (`tar`, `ssh`). */
  readonly command: string;
  /** Its arguments, passed with no shell. */
  readonly args: readonly string[];
  /** The folder it runs in; the caller's when absent. */
  readonly cwd?: string | undefined;
  /** Variables added to the inherited environment. */
  readonly env?: Readonly<Record<string, string>> | undefined;
};

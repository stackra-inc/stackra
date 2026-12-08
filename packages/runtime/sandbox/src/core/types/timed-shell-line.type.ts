/**
 * Stackra file contract:
 * Purpose: `TimedShellLine`, what `timedShellLine` answers: the shell line that runs a command under its time limit,
 *          and that limit in whole seconds for the provider call's own deadline.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: exec with a time limit).
 */

/**
 * A command as one shell line, ready for a provider that takes a command string.
 *
 * @example
 * const timed: TimedShellLine = { line: "'timeout' '-s' 'KILL' '5s' 'npm' 'test'", seconds: 5 };
 */
export interface TimedShellLine {
  /** The quoted line: `timeout -s KILL <n>s <command…>`, with standard input piped in front when the request has some. */
  readonly line: string;

  /** The time limit in whole seconds, at least 1, which the provider call adds its own margin to. */
  readonly seconds: number;
}

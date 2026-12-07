/**
 * Stackra file contract:
 * Purpose: `ConsumerGateDeps`, the two things a gate run takes from outside: a process runner and `git rev-parse
 *          HEAD`, so a test fakes both.
 * Boundary: type only; `createConsumerGateDeps` builds the real one.
 * Runtime: node
 * Governing contract: ADR 0500 (decision 3); STA-1813.
 */

/** The outside world of one gate run. */
export type ConsumerGateDeps = {
  /**
   * Runs argv in `cwd` with its output in `logFile` (no shell); returns the exit code. `env` adds variables on top of
   * the caller's environment for this one run (the scaffold steps set `STACKRA_DELEGATED=1` so core's own CLI runs
   * in an app that has not installed its pinned `@stackra/cli` yet).
   */
  readonly exec: (
    argv: readonly string[],
    where: { cwd: string; logFile: string; env?: Readonly<Record<string, string>> },
  ) => number;

  /** The commit a directory is at, or `undefined` when it is not a repository. */
  readonly head: (dir: string) => string | undefined;
};

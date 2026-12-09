/**
 * Stackra file contract:
 * Purpose: `WorkerClosureViolation`, one module a driver's static import closure reaches that a Worker must not load:
 *          the module as imported (`node:fs`, `pg`) and the shortest chain of repository files from the driver to the
 *          file that imports it.
 * Boundary: type only; `workerDriverClosure` fills it, `checkWorkerDriverClosure` prints it, the `--json` report of
 *           `stackra validate --repository` carries it.
 * Runtime: node
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3921.
 */

/** A refused module and how the driver reaches it. */
export type WorkerClosureViolation = {
  /** The module as written, a bare Node built-in normalised to `node:<name>` (`node:fs`, `pg`, `ioredis/built`). */
  readonly module: string;

  /** Repository-relative files from the driver's own file to the importing file, in import order. */
  readonly chain: readonly string[];
};

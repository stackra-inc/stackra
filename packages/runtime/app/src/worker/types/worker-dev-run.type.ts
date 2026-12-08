/**
 * Stackra file contract:
 * Purpose: `WorkerDevRun`, what `workerDevRun` answers for an isolate that is the local `stackra dev` run of a Workers
 *          service (STA-3793): whether its dev database serves one session only (PGlite), so the generated boot keeps
 *          each invocation on one connection.
 * Boundary: a type only. Its presence is the answer "this is the local dev run"; a deployed isolate gets `undefined`
 *           from `workerDevRun`, never a value of this type.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 1 and 3); STA-3793.
 */

/** The local `stackra dev` run of a Workers isolate. */
export type WorkerDevRun = {
  /**
   * Whether the dev database serves one Postgres session (PGlite through `pglite-server`): the boot then connects the
   * Hyperdrive driver with `singleSession`, one connection per invocation and a nested `requiresNew` transaction as a
   * savepoint on it, because PGlite cannot serve a second session while the first holds a transaction.
   */
  readonly singleSession: boolean;
};

/**
 * Stackra file contract:
 * Purpose: `WorkerTestDatabase`, the Postgres a `worker` tier test runs against: the direct URL, the URL the Worker's
 *          Hyperdrive binding reaches (a transaction pool, or the direct URL without one) and whether that is a real
 *          transaction pool.
 * Boundary: a type only; the test's own database, never a deployed one.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 11).
 */

/** The database of a worker test. */
export interface WorkerTestDatabase {
  /** The direct URL: migrations, roles and fixtures. */
  readonly direct: string;
  /** The URL the Worker's Hyperdrive binding reaches: the transaction pool, or the direct URL without one. */
  readonly pooled: string;
  /** Whether `pooled` is a real transaction pool (so the no-leak checks mean something). */
  readonly transactionPool: boolean;
}

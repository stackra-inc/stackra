/**
 * Stackra file contract:
 * Purpose: `JOB_TABLE`, the names a Postgres-backed queue driver reads and writes: the job table `queue.jobs`, the
 *          batch table `queue.job_batches` and the columns a job row is read from. Shared by the engine target's
 *          `postgres` driver and the Workers target's `cloudflare_queues` driver, which keep the same rows (ADR 0542
 *          decision 4), so both spell every name once.
 * Boundary: a frozen constant of literals; the tables are created by this package's migrations (`queue.0001` to
 *           `queue.0004`). Internal to this package.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decisions 1, 2 and 3); ADR 0160 (raw SQL is parameterised and typed with zod); ADR 0542
 *                     (decision 4).
 */

/** The job tables and the columns of a job row. */
export const JOB_TABLE = Object.freeze({
  /** The job table, in the package's schema. */
  jobs: '"queue"."jobs"',
  /** The batch table, in the package's schema. */
  batches: '"queue"."job_batches"',
  /** The columns a job is read from. */
  columns:
    "id, queue, job_key, input, origin, scope_id, scope_path, idempotency_key, unique_key, caused_by, status, attempts, run_at, lease, last_error, " +
    "priority, scope_concurrency, throttle, batch_id, chain, traceparent, tracestate",
});

/**
 * Stackra file contract:
 * Purpose: `WORKER_TEST_ENV`, the environment variables the `worker` tier reads (turbo passes `STACKRA_WORKER_TEST_*`
 *          and `TESTBED_POSTGRES_HOST` through to `test:worker`): the direct Postgres URL migrations and fixtures use,
 *          the pooled URL the Worker's Hyperdrive binding gets (a pgbouncer in transaction mode standing in for
 *          Hyperdrive, so session state cannot survive a transaction), and the testbed's Postgres host used when
 *          neither URL is set.
 * Boundary: names only; no value is defined here. A test with no database configured skips with its reason.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 11); ADR 0173 (names, never values).
 */

/** The variables of the `worker` tier. */
export const WORKER_TEST_ENV = Object.freeze({
  /** The direct Postgres URL (migrations, roles and fixtures; never through the pool). */
  directUrl: "STACKRA_WORKER_TEST_DATABASE_URL",
  /** The pooled URL the Worker's Hyperdrive binding reaches (pgbouncer, transaction mode). */
  pooledUrl: "STACKRA_WORKER_TEST_POOLED_URL",
  /** The testbed's Postgres host (`postgres` user, trust auth), used when no URL is set. */
  testbedHost: "TESTBED_POSTGRES_HOST",
} as const);

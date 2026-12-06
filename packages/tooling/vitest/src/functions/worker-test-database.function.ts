/**
 * Stackra file contract:
 * Purpose: `workerTestDatabase(env)`, the Postgres a `worker` tier test runs against: the direct URL (migrations, roles
 *          and fixtures) and the pooled URL the Worker's Hyperdrive binding reaches (a pgbouncer in transaction mode
 *          standing in for Hyperdrive). From `STACKRA_WORKER_TEST_DATABASE_URL` and `STACKRA_WORKER_TEST_POOLED_URL`;
 *          the pooled URL falls back to the direct one (no pool), and both fall back to the testbed's
 *          `TESTBED_POSTGRES_HOST` (`postgres` user, trust auth). `undefined` when none is set, so a test skips with
 *          its reason instead of failing on a machine with no database.
 * Boundary: pure over `env`; connects to nothing. The URLs are the test's own database, never a deployed one.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 11: settings that do not leak through a transaction pool).
 */
import { WORKER_TEST_ENV } from "../constants/worker-test-env.constant.ts";
import type { WorkerTestDatabase } from "../types/worker-test-database.type.ts";

/**
 * The database of a worker test, or `undefined` when none is configured.
 *
 * @param env - the process environment (default `process.env`).
 * @example
 * const database = workerTestDatabase();
 * if (database === undefined) it.skip("no Postgres for the worker tier (set STACKRA_WORKER_TEST_DATABASE_URL)", () => {});
 */
export function workerTestDatabase(
  env: Readonly<Record<string, string | undefined>> = process.env,
): WorkerTestDatabase | undefined {
  const host = env[WORKER_TEST_ENV.testbedHost];
  const direct =
    env[WORKER_TEST_ENV.directUrl] ||
    (host ? `postgres://postgres@${host}:5432/postgres` : undefined);
  if (direct === undefined || direct === "") return undefined;
  const pool = env[WORKER_TEST_ENV.pooledUrl];
  return { direct, pooled: pool || direct, transactionPool: Boolean(pool) };
}

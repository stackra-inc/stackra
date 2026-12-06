/**
 * Stackra file contract:
 * Purpose: `hyperdriveInvocation`, the invocation scope the generated Workers entry runs around every invocation when
 *          `database.driver` is `hyperdrive`: `Database.current().invocation(work)`, so the invocation's connections
 *          are open for its work and closed after.
 * Boundary: structurally a `WorkerInvocationScope` of @stackra/app/worker, without importing it. Throws a `TypeError`
 *           when the connected database is not the Hyperdrive driver (a wiring error, never a request's fault), and
 *           whatever `Database.current()` throws when no database is connected yet. Every task of the invocation that
 *           queries must run inside `work`, including a `waitUntil` task: the entry calls
 *           `ctx.waitUntil(hyperdriveInvocation(task))` while the invocation's work still runs, and that nested call
 *           keeps the invocation's connections open until the task ends, after the answer is sent.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 3 and 5).
 */
import { Database } from "#core/ports/database.port";
import { HyperdriveDatabaseDriver } from "#worker/drivers/hyperdrive-database.driver";

/**
 * Runs `work` inside this invocation's database connections.
 *
 * @throws TypeError when the connected database is not the Hyperdrive driver.
 * @throws Error when no database is connected (from `Database.current()`), and whatever `work` throws.
 * @example
 * // .stackra/entry/worker.ts
 * scopes: [hyperdriveInvocation]
 */
export function hyperdriveInvocation<T>(work: () => Promise<T>): Promise<T> {
  const database = Database.current();
  if (!(database instanceof HyperdriveDatabaseDriver))
    throw new TypeError(
      `hyperdriveInvocation runs on the hyperdrive database only, but the connected database is ${database.constructor.name}: set database.driver to hyperdrive on the Workers target, or leave this scope out`,
    );
  return database.invocation(work);
}

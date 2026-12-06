/**
 * Stackra file contract:
 * Purpose: `hyperdriveInvocation`, the invocation scope the generated Workers entry runs around every invocation when
 *          `database.driver` is `hyperdrive`: `Database.current().invocation(work)`, so the invocation's connection is
 *          open for its work and closed after.
 * Boundary: structurally a `WorkerInvocationScope` of @stackra/app/worker, without importing it. Throws a `TypeError`
 *           when the connected database is not the Hyperdrive driver (a wiring error, never a request's fault).
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 3 and 5).
 */

/**
 * Runs `work` inside this invocation's database connection.
 *
 * @throws Error always, until lane `data` (STA-3397) fills it.
 * @example
 * // .stackra/entry/worker.ts
 * scopes: [hyperdriveInvocation]
 */
export function hyperdriveInvocation<T>(_work: () => Promise<T>): Promise<T> {
  throw new Error("not implemented in contract: hyperdriveInvocation (STA-3397, lane data)");
}

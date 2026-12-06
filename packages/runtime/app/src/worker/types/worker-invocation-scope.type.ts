/**
 * Stackra file contract:
 * Purpose: `WorkerInvocationScope`, a wrapper the Workers service runtime runs around every invocation's work: it opens
 *          what may live only as long as one invocation (a Hyperdrive connection) and closes it after the work.
 * Boundary: a type only, structural on purpose: a driver package exports a function of this shape (the database
 *           package's `hyperdriveInvocation`) without importing @stackra/app. Workers forbid reusing an I/O object
 *           across invocations, so per-invocation resources open here and never at isolate scope.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 3 and 5).
 */

/** Runs `work` inside one invocation's resources. */
export type WorkerInvocationScope = <T>(work: () => Promise<T>) => Promise<T>;

/**
 * Stackra file contract:
 * Purpose: `LockedWork`, the work `Locks.with` and `Locks.tryWith` run under a lease: it gets the lease and a signal
 *          that aborts with `LockLeaseLostError` once the lease is lost.
 * Boundary: a type only. Holders must honour the signal: long work checks it between steps
 *           (`signal.throwIfAborted()`) and passes it to calls that take one; work that ignores it keeps running
 *           without the lock, guarded only by the lease's fencing token.
 * Runtime: isomorphic
 * Governing contract: ADR 0149 (decision 3; 2026-12-09 amendment: the lease-lost signal, STA-3965).
 */
import type { LockLease } from "#contracts/index";

/** Work under a lease. */
export type LockedWork<T> = (lease: LockLease, signal: AbortSignal) => Promise<T>;

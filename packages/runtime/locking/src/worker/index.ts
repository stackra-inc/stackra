/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./worker` entry of @stackra/locking (ADR 0542): the Durable Object lock driver, its
 *          `LockObject` class and the structural Durable Object types, until `stackra gen` writes the entry barrels
 *          (STA-339).
 * Boundary: names each re-export and declares nothing. Runs in a Worker only: it reads `cloudflare:workers`. Imports
 *           `.` and `./contracts` through their aliases; neither imports it.
 * Runtime: worker
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note (`./worker` entry); ADR 0542.
 */
export { DurableObjectLockDriver } from "#worker/drivers/durable-object-lock.driver";
export { LockObject } from "#worker/objects/lock.object";
export type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";
export type { DurableObjectStateLike } from "#worker/types/durable-object-state-like.type";

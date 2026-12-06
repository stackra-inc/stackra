/**
 * Stackra file contract:
 * Purpose: `WORKER_GUARDED_REQUESTS`, the request containers whose request already passed the request guards: an
 *          upgrade request runs them before the upgrade hook, and when the hook does not take the request the routed
 *          call that follows must not run them again on the same request (a one-time check such as the edge nonce
 *          would refuse its own second look).
 * Boundary: internal to the `./worker` entry; a `WeakSet` keyed by the invocation's request container, which is new
 *           for every invocation, so a mark never outlives its request.
 * Runtime: worker
 * Governing contract: ADR 0457 (request guards); ADR 0437 (each check once, in order); ADR 0542 (decision 1).
 */

/** The request containers whose request passed the guards. */
export const WORKER_GUARDED_REQUESTS = new WeakSet<object>();

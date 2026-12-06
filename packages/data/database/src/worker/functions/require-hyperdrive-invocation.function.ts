/**
 * Stackra file contract:
 * Purpose: `requireHyperdriveInvocation()`, the running invocation's Hyperdrive connections, for the routed Kysely
 *          driver and the routed connection gate.
 * Boundary: reads `HYPERDRIVE_INVOCATION` only. Outside an invocation it throws an `Error` that says how to fix the
 *           wiring (a query that runs outside `hyperdriveInvocation` has no connection a Worker may use), never a
 *           silent fallback to a shared connection. A query that inherited the async context of an invocation whose
 *           connections already closed (a `waitUntil` task the entry did not wrap) is refused the same way, instead
 *           of failing deep inside `pg` on an ended pool.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 3 and 5).
 */
import { HYPERDRIVE_INVOCATION } from "#worker/constants/hyperdrive-invocation.constant";
import type { HyperdriveInvocationState } from "#worker/types/hyperdrive-invocation-state.type";

/**
 * The running invocation's connections.
 *
 * @throws Error when no invocation runs, or the running one's connections are closed.
 * @example
 * const { driver } = requireHyperdriveInvocation();
 */
export function requireHyperdriveInvocation(): HyperdriveInvocationState {
  const state = HYPERDRIVE_INVOCATION.getStore();
  if (state === undefined)
    throw new Error(
      "A query reached the hyperdrive database outside an invocation: the Workers entry runs every fetch, queue and scheduled invocation (and every waitUntil task that queries) inside hyperdriveInvocation",
    );
  if (state.closed)
    throw new Error(
      "A query reached the hyperdrive database after its invocation closed its connections: wrap every waitUntil task that queries in hyperdriveInvocation, entered before the invocation's work ends",
    );
  return state;
}

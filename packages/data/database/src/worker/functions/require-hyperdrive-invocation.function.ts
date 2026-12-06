/**
 * Stackra file contract:
 * Purpose: `requireHyperdriveInvocation()`, the running invocation's Hyperdrive connections, for the routed Kysely
 *          driver and the routed connection gate.
 * Boundary: reads `HYPERDRIVE_INVOCATION` only. Outside an invocation it throws an `Error` that says how to fix the
 *           wiring (a query that runs outside `hyperdriveInvocation` has no connection a Worker may use), never a
 *           silent fallback to a shared connection.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 3 and 5).
 */
import { HYPERDRIVE_INVOCATION } from "#worker/constants/hyperdrive-invocation.constant";
import type { HyperdriveInvocationState } from "#worker/types/hyperdrive-invocation-state.type";

/**
 * The running invocation's connections.
 *
 * @throws Error when no invocation runs.
 * @example
 * const { driver } = requireHyperdriveInvocation();
 */
export function requireHyperdriveInvocation(): HyperdriveInvocationState {
  const state = HYPERDRIVE_INVOCATION.getStore();
  if (state === undefined)
    throw new Error(
      "A query reached the hyperdrive database outside an invocation: the Workers entry runs every fetch, queue and scheduled invocation (and every waitUntil task that queries) inside hyperdriveInvocation",
    );
  return state;
}

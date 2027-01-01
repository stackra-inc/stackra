/**
 * Stackra file contract:
 * Purpose: `EGRESS_RUNTIME_STATE`, the process's egress runtime: the one a host or a test set with `setEgressRuntime`,
 *          and the platform's own once `egressRuntime()` detected it.
 * Boundary: internal (not in the barrel); read and written by `egress-runtime.function.ts` only. One per module
 *           instance, so a test that sets a fake clears it again in `afterEach`.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 4).
 */
import type { EgressRuntime } from "#core/types/egress-runtime.type";

/** The runtime set, and the one detected. */
export const EGRESS_RUNTIME_STATE: {
  set: EgressRuntime | undefined;
  detected: EgressRuntime | undefined;
} = {
  set: undefined,
  detected: undefined,
};

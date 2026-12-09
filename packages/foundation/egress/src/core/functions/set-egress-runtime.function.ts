/**
 * Stackra file contract:
 * Purpose: `setEgressRuntime(runtime)`, which makes `runtime` the egress runtime every guarded call uses unless it
 *          passes its own; `undefined` goes back to the platform's own (`egressRuntime()` detects it).
 * Boundary: process-wide state. A test sets a fake (`@stackra/egress/testing`) in `beforeEach` and clears it in
 *           `afterEach`; a host sets one at boot only when it must replace the platform's (a proxy of its own).
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 4).
 */
import { EGRESS_RUNTIME_STATE } from "#core/constants/egress-runtime-state.constant";
import type { EgressRuntime } from "#core/types/egress-runtime.type";

/**
 * Makes `runtime` the one guarded calls use; `undefined` goes back to the platform's own.
 *
 * @example
 * beforeEach(() => setEgressRuntime(fakeEgressRuntime({ "hooks.acme.example": ["93.184.215.14"] })));
 * afterEach(() => setEgressRuntime(undefined));
 */
export function setEgressRuntime(runtime: EgressRuntime | undefined): void {
  EGRESS_RUNTIME_STATE.set = runtime;
}

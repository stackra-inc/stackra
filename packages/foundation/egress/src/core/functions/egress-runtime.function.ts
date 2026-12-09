/**
 * Stackra file contract:
 * Purpose: `egressRuntime()`, the egress runtime every guarded call uses unless it passes its own. One a host or a
 *          test set (`setEgressRuntime`) wins; otherwise the platform's is detected once: Node (system
 *          resolver, pinned sockets), Workers (DNS over HTTPS, the platform fetch behind Cloudflare's egress), or any
 *          other `fetch` platform (no resolver: a browser or Hermes, which no tenant can use against the server).
 * Boundary: process-wide state, so call sites in isomorphic packages need no wiring to get the right runtime. A test
 *           sets a fake (`@stackra/egress/testing`) in `beforeEach` and clears it with `setEgressRuntime(undefined)`.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 4).
 */
import { EGRESS_RUNTIME_STATE } from "#core/constants/egress-runtime-state.constant";
import { dohResolver } from "#core/functions/doh-resolver.function";
import { fetchEgressRuntime } from "#core/functions/fetch-egress-runtime.function";
import { nodeEgressRuntime } from "#core/functions/node-egress-runtime.function";
import type { EgressRuntime } from "#core/types/egress-runtime.type";

/** The platform's own runtime. */
function detect(): EgressRuntime {
  if (globalThis.navigator?.userAgent === "Cloudflare-Workers")
    return fetchEgressRuntime("workers", dohResolver());
  return nodeEgressRuntime() ?? fetchEgressRuntime("fetch");
}

/**
 * The runtime guarded calls use.
 *
 * @example
 * egressRuntime().name; // "node" in a Node service
 */
export function egressRuntime(): EgressRuntime {
  if (EGRESS_RUNTIME_STATE.set !== undefined) return EGRESS_RUNTIME_STATE.set;
  EGRESS_RUNTIME_STATE.detected ??= detect();
  return EGRESS_RUNTIME_STATE.detected;
}

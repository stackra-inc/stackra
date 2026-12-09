/**
 * Stackra file contract:
 * Purpose: `OUTBOUND_OBSERVERS`, the observers `addOutboundObserver` registered; `outboundFetch` reports every call's
 *          outcome to each of them.
 * Boundary: module state, one set per JavaScript realm (a Node process, a Worker isolate); internal, never exported
 *           from the entry. Written only by `addOutboundObserver` and its returned remover.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O5: the observability extension point, STA-3923).
 */
import type { OutboundObserver } from "#core/types/outbound-observer.type";

/** The registered observers, in registration order. */
export const OUTBOUND_OBSERVERS: Set<OutboundObserver> = new Set();

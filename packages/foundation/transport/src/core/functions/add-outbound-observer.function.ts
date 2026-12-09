/**
 * Stackra file contract:
 * Purpose: `addOutboundObserver`, registers a function told the outcome of every `outboundFetch` call in this realm,
 *          and returns the function that removes it again.
 * Boundary: the observability extension point (ADR 0260 amendment 2026-12-09, decision O5). It records nothing
 *           itself: the observability work registers an observer that writes duration and outcome metrics through
 *           the `Metrics` port. Registering the same function twice keeps one registration.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O5, STA-3923).
 */
import { OUTBOUND_OBSERVERS } from "#core/constants/outbound-observers.constant";
import type { OutboundObserver } from "#core/types/outbound-observer.type";

/**
 * Tells `observer` every outbound call's outcome until the returned function is called.
 *
 * @example
 * const stop = addOutboundObserver((outcome) => metrics.histogram("outbound.duration", outcome.milliseconds));
 * stop(); // at shutdown, or at the end of a test
 */
export function addOutboundObserver(observer: OutboundObserver): () => void {
  OUTBOUND_OBSERVERS.add(observer);
  return () => {
    OUTBOUND_OBSERVERS.delete(observer);
  };
}

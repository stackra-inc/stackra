/**
 * Stackra file contract:
 * Purpose: `OutboundObserver`, a function told the outcome of every outbound call: the extension point where the
 *          observability work adds duration and outcome metrics.
 * Boundary: a type only. An observer runs after the call settled and must not throw; whatever it throws is dropped,
 *           so a broken metric can never fail a call.
 * Runtime: isomorphic
 * Governing contract: ADR 0260 (amendment 2026-12-09, decision O5, STA-3923).
 */
import type { OutboundOutcome } from "#core/types/outbound-outcome.type";

/**
 * Told every outbound call's outcome.
 *
 * @example
 * addOutboundObserver((outcome) => histogram.record(outcome.milliseconds, { name: outcome.name, result: outcome.result }));
 */
export type OutboundObserver = (outcome: OutboundOutcome) => void;

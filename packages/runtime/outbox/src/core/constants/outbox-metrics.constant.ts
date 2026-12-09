/**
 * Stackra file contract:
 * Purpose: `OUTBOX_METRICS`, the names of the counters the inboxes record on the `Metrics` port when one is bound.
 * Boundary: internal; dotted names after the package key. Attributes are ids and codes (the wire name), never a
 *           payload, an actor or a scope.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1: OpenTelemetry metrics through the `Metrics` port); STA-3981.
 */

/** The inbox's counters. */
export const OUTBOX_METRICS = Object.freeze({
  /** A received event was refused because its actor does not belong to the scope its envelope claims (STA-3981). */
  inboxActorMismatch: "outbox.inbox.actor_mismatch",
});

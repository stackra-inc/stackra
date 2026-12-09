/**
 * Stackra file contract:
 * Purpose: `FISCAL_METRICS`, the names of the gauges `FiscalService` sets on each submit run: the age of the oldest
 *          record still waiting for its authority, per driver, and the time the run last completed (the submit run's
 *          heartbeat).
 * Boundary: a frozen constant, internal to this package; the service writes these through the `Metrics` port when one
 *           is bound. The only label is the driver key (low cardinality): never a unit id, a document or a reference.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1: OpenTelemetry metrics; decision 4: heartbeats); ADR 0364 (decision 3).
 */

/** The fiscal service's metric names. */
export const FISCAL_METRICS = Object.freeze({
  /**
   * Seconds since the oldest still-`sealed` record of a driver was sealed, set after each `submitPending` run (0 when
   * the run left none of that driver's records). Label `driver`. A legal reporting window (ZATCA: 24 hours) is the
   * alert threshold.
   */
  pendingOldestAge: "fiscal.pending.oldest_age",
  /** The epoch second at which a `submitPending` run last completed; a stale value means the submit cron stopped. */
  submitHeartbeat: "fiscal.submit.heartbeat",
});

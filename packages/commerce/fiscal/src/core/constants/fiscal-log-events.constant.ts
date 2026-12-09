/**
 * Stackra file contract:
 * Purpose: `FISCAL_LOG_EVENTS`, the structured log events of `FiscalService`: a submit run or a poll run that stopped
 *          at an unreachable authority, leaving the rest of the unit's records for the next run.
 * Boundary: a frozen constant, internal to this package; the service writes these through the `Logger` port when one
 *           is bound, with the driver key, the unit id, how many records of the run were left, the refusal's code and
 *           status, never a document, a payload or a credential.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (structured log events); ADR 0184 (telemetry); ADR 0364 (decision 3).
 */

/** The fiscal service's log events. */
export const FISCAL_LOG_EVENTS = Object.freeze({
  /** `submitPending` stopped at a record whose authority did not take it; the rest stay sealed for the next run. */
  submitStopped: "fiscal.submit_stopped",
  /** `pollSubmitted` stopped at a record whose authority could not be asked; the rest stay submitted. */
  pollStopped: "fiscal.poll_stopped",
});

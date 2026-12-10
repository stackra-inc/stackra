/**
 * Stackra file contract:
 * Purpose: `AUDIT_WRITE_FAILED_METRIC`, the counter (`audit.write_failed`, labelled by the event's name) that
 *          `recordAuditEvent` and the pipeline add one to when the `AuditTrail` refuses an entry (STA-3958), so a gap in
 *          the audit trail is alertable, never only a missing row.
 * Boundary: a module-level constant; its one label is the event's name, never an id.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); ADR 0184 (the counter).
 */

/** The counter of audit events the trail refused, labelled `event`. */
export const AUDIT_WRITE_FAILED_METRIC = "audit.write_failed";

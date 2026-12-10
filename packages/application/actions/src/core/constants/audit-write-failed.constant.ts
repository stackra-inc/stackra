/**
 * Stackra file contract:
 * Purpose: `AUDIT_WRITE_FAILED`, the error log line (beside the counter `AUDIT_WRITE_FAILED_METRIC`)
 *          that `recordAuditEvent` writes when the `AuditTrail` refuses an event (STA-3958), so a gap
 *          in the audit trail is visible and alertable, never only a missing row.
 * Boundary: module-level constants; the log line carries the event's name and the error's class name, never its
 *           message.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958); ADR 0184 (the counter).
 */

/** The log event of an audit event the trail refused. */
export const AUDIT_WRITE_FAILED = "audit_write_failed";

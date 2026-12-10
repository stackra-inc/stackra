/**
 * Stackra file contract:
 * Purpose: `REFUSAL_AUDIT_FAILED`, the log event the pipeline writes when the audit entry of a refused call cannot be
 *          written: the call still answers its refusal, and the lost entry is logged and reported once.
 * Boundary: a log event code; the line carries the call's key and id and the audit store's error, never the input.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (audit evidence); ADR 0147 (structured log events); ADR 0232 (amendment of 2026-12-09:
 *                     a failed refusal-audit write never masks the refusal).
 */

/** The log event of a refused call whose audit entry was not written. */
export const REFUSAL_AUDIT_FAILED = "actions.refusal_audit_failed";

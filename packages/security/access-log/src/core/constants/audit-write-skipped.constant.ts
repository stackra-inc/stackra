/**
 * Stackra file contract:
 * Purpose: `AUDIT_WRITE_SKIPPED`, the logger event written when `PostgresAuditTrailDriver` gets the entry of a call in no
 *          tenant, which its tenant-owned table cannot hold, so an operator alerts on one stable code.
 * Boundary: a module-level constant (SCREAMING_SNAKE, ADR 0231). Since STA-3958 the driver no longer skips such an
 *           entry: it files it on the platform chain (`PLATFORM_AUDIT_SCOPE_ID`), so this code is no longer written. It
 *           stays exported for alert rules that still name it, and is removed in the next major.
 * Runtime: isomorphic
 * Governing contract: ADR 0231 (snake_case machine codes); ADR 0184 (telemetry); ADR 0465 (decision 4).
 */

/**
 * The log event of an audit entry the Postgres store could not hold.
 *
 * @deprecated since STA-3958 a scope-less entry joins the platform chain (`PLATFORM_AUDIT_SCOPE_ID`); nothing writes it.
 */
export const AUDIT_WRITE_SKIPPED = "audit_write_skipped";

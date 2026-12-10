/**
 * Stackra file contract:
 * Purpose: `LOG_RETENTION`, the floor ADR 0184 decision 5 sets for every root runway's `observability.logs`: logs
 *          searchable for at least 30 days (`hotDays`) and archived for at least 13 months (`coldMonths`) (STA-3956).
 * Boundary: data only; `checkLogRetention` reads it. The floors equal @stackra/infra-observability's
 *           `OBSERVABILITY_SCHEMA` defaults, so a root that omits the block passes.
 * Runtime: node
 * Governing contract: ADR 0184 (decision 5: 30 days hot, 13 months archived; amendment of 9 Dec 2026, STA-3956).
 */

/** The retention floor of ADR 0184 decision 5. */
export const LOG_RETENTION = Object.freeze({ hotDays: 30, coldMonths: 13 });

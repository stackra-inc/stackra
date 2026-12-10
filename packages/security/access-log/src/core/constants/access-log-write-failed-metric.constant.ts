/**
 * Stackra file contract:
 * Purpose: `ACCESS_LOG_WRITE_FAILED_METRIC`, the counter of access records the sink refused (STA-3958), labelled
 *          `classification` and `failClosed`, so a gap in the access log is alertable, not only a log line.
 * Boundary: a module-level constant; its labels are a classification code and a flag, never an id.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 5 and the amendment of 9 Dec 2026, STA-3958); ADR 0184 (telemetry).
 */

/** The counter of access records the sink refused. */
export const ACCESS_LOG_WRITE_FAILED_METRIC = "access_log.write_failed";

/**
 * Stackra file contract:
 * Purpose: `EGRESS_AUDIT_SINK_DRIVERS`, the names of this package's `EgressAuditSink` drivers.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the config schema and the
 *           `DriverRegistry` augmentation read it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16); ADR 0543 (decisions 4 and 8).
 */

/** The `EgressAuditSink` drivers: `log` (the default, a structured log line) and `memory` (tests). */
export const EGRESS_AUDIT_SINK_DRIVERS = ["log", "memory"] as const;

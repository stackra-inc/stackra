/**
 * Stackra file contract:
 * Purpose: `REPORT_GROUP`, the name of the reporting endpoint group the policy's `report-to` directive and the
 *          `Reporting-Endpoints` header share.
 * Boundary: a name only; both headers print it, so a browser that supports `report-to` finds the endpoint, and one that
 *           does not falls back to the `report-uri` directive. Internal.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (edge headers); STA-3979.
 */

/** The reporting group name. */
export const REPORT_GROUP = "csp";

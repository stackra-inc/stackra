/**
 * Stackra file contract:
 * Purpose: `SANDBOX_EGRESS_EVENT`, the log event of one egress audit entry the `log` driver writes.
 * Boundary: data only; snake_case (ADR 0231).
 * Runtime: isomorphic
 * Governing contract: ADR 0231; ADR 0543 (decision 4).
 */

/** The egress audit's log event. */
export const SANDBOX_EGRESS_EVENT = "sandbox_egress";

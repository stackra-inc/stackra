/**
 * Stackra file contract:
 * Purpose: `LOCKING_METRICS`, the counters `Locks` records through the bound `Metrics`: `locking.lease_lost`, one per
 *          held lease that could not be renewed.
 * Boundary: constants only; a count carries no attributes, so no lock key reaches the metrics exporter.
 * Runtime: isomorphic
 * Governing contract: ADR 0149 (2026-12-09 amendment, STA-3965); ADR 0184 (decision 1: metrics through the port).
 */

/** The counters of `Locks`. */
export const LOCKING_METRICS = Object.freeze({
  /** Leases lost while their work ran. */
  leaseLost: "locking.lease_lost",
} as const);

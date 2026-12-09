/**
 * Stackra file contract:
 * Purpose: `LOCKING_LOG_EVENTS`, the events `Locks` logs: `locking.lease_lost`, an error-level line each time a held
 *          lease could not be renewed.
 * Boundary: constants only. Attributes carry the lock keys and the lease's fencing token, never a value the work held.
 * Runtime: isomorphic
 * Governing contract: ADR 0149 (2026-12-09 amendment, STA-3965); ADR 0184 (decision 1: metrics through the port).
 */

/** The log events of `Locks`. */
export const LOCKING_LOG_EVENTS = Object.freeze({
  /** A held lease could not be renewed; its work was told to stop. */
  leaseLost: "locking.lease_lost",
} as const);

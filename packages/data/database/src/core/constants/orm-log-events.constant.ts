/**
 * Stackra file contract:
 * Purpose: `ORM_LOG_EVENTS`, the `Logger` events MikroORM's own output becomes once `observedLogger` routes it through
 *          @stackra/logger: one per statement under `debug` (its normalised shape, never its values), and one per
 *          message of the ORM itself (discovery, deprecations, warnings, errors).
 * Boundary: data only; snake_case codes in the `database.` namespace (ADR 0231).
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment 2026-12-09, STA-3957: ORM output goes through the logger's redaction); ADR
 *                     0231 (snake_case codes).
 */

/** The events. */
export const ORM_LOG_EVENTS = Object.freeze({
  /** A statement under `debug`: the normalised shape, verb, table, duration, rows and replica flag. */
  query: "database.query",
  /** A message of the ORM itself, with its MikroORM namespace (`discovery`, `info`, `deprecated`). */
  message: "database.orm_message",
});

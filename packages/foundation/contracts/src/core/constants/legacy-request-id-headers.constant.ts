/**
 * Stackra file contract:
 * Purpose: `LEGACY_REQUEST_ID_HEADERS`, the names a request id travelled in before `REQUEST_ID_HEADER` was the only
 *          one: `x-figentra-request-id`, the edge Worker's signed request id until 0.38. A reader accepts them after
 *          the canonical header, for one release, so an edge Worker deployed before the upgrade keeps working.
 * Boundary: a frozen list; the only place the old names are written. `requestIdOf` and the edge header guard read
 *           it, nothing else does: the repo check `legacy-request-id-headers` refuses the names anywhere else, and
 *           everywhere once the repository reaches the sunset release (0.39.0).
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09: one correlation id, the legacy names for one release);
 *                     ADR 0437; STA-3949.
 */

/** The request id headers accepted after `REQUEST_ID_HEADER` until 0.39.0. */
export const LEGACY_REQUEST_ID_HEADERS: readonly ["x-figentra-request-id"] = Object.freeze([
  "x-figentra-request-id",
] as const);

/**
 * Stackra file contract:
 * Purpose: `REALTIME_CONFORMANCE_PERMISSION`, the permission every broadcast of `runRealtimeDriverConformance`
 *          carries, so a driver's `connect(channel)` subscribes a session that holds it.
 * Boundary: data only, in the `./testing` entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */

/** The permission the suite's broadcasts need. */
export const REALTIME_CONFORMANCE_PERMISSION = "conformance.event.read";

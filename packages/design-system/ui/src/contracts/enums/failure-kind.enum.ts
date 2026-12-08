/**
 * Stackra file contract:
 * Purpose: `FailureKind`, the small set of kinds every failure is sorted into, so one failure reads the same in a
 *          toast, an inline error and an ErrorState: `validation` (something entered breaks a rule), `permission` (not
 *          allowed), `entitlement` (the plan does not include it), `expired` (the session ended), `not-found`,
 *          `conflict` (it changed meanwhile), `rate-limited` (too many tries), `network` (the server could not be
 *          reached), `unavailable` (the service is down for now), `integration` (a connected service failed) and
 *          `server` (anything else, the catch-all, last).
 * Boundary: the values only; `failureOf` sorts an error into one and the catalogue words each (`ui::failure.*`). Not
 *           `@stackra/errors`' `ErrorKind`, the ten refusal kinds of the envelope: this is what a person is told, so it
 *           has its own name (STA-1383).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0140 (error envelope); STA-3746 (one error list, owner approval
 *          2026-12-08).
 */

/** The failure kinds, `server` last as the catch-all. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the kinds carry no labels.
export const FailureKind = Object.freeze([
  "validation",
  "permission",
  "entitlement",
  "expired",
  "not-found",
  "conflict",
  "rate-limited",
  "network",
  "unavailable",
  "integration",
  "server",
] as const);

/** One kind of failure. */
export type FailureKind = (typeof FailureKind)[number];

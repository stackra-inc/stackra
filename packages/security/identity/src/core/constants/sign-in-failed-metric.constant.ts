/**
 * Stackra file contract:
 * Purpose: `SIGN_IN_FAILED_METRIC`, the counter every failed BFF sign-in callback adds one to (STA-3966), labelled
 *          `reason` with the `SignInFailureReason`.
 * Boundary: a module-level constant written through the contracts' `Metrics` port; its only label is the reason, a
 *           low-cardinality code, never an id, a reference or a token.
 * Runtime: isomorphic
 * Governing contract: STA-3966; ADR 0184 (telemetry).
 */

/** The counter of failed sign-in callbacks. */
export const SIGN_IN_FAILED_METRIC = "identity.sign_in.failed";

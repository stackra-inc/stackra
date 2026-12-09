/**
 * Stackra file contract:
 * Purpose: `SIGN_IN_FAILED`, the logger event written at warn level when one BFF sign-in callback fails (STA-3966);
 *          the `SignInFailureReason` and whether it is retryable are fields.
 * Boundary: a module-level constant (SCREAMING_SNAKE, ADR 0231) written through the contracts' `Logger` port. The
 *           fields that go with it never hold a token, a code, a state, a nonce or a user's address.
 * Runtime: isomorphic
 * Governing contract: STA-3966; ADR 0231 (snake_case machine codes); ADR 0184 (telemetry).
 */

/** Warn level: one sign-in callback failed. */
export const SIGN_IN_FAILED = "identity_sign_in_failed";

/**
 * Stackra file contract:
 * Purpose: `STORE_REVIEW_SIGN_IN_REFUSED`, the logger event written at warn level when one store review sign-in check is refused;
 *          the reason (`wrong_code`, `other_address`, `feature_off`, `code_not_ready`, `rate_limited`) is a field.
 * Boundary: a module-level constant (SCREAMING_SNAKE, ADR 0231) written through the contracts' `Logger` port, the alert
 *           path every Stackra service uses (`access_log_write_failed` is the same pattern). The fields that go with
 *           it never hold an email address, a network address or a code.
 * Runtime: isomorphic
 * Governing contract: STA-3694; ADR 0231 (snake_case machine codes); ADR 0184 (telemetry).
 */

/** Warn level: one review sign-in check was refused. */
export const STORE_REVIEW_SIGN_IN_REFUSED = "identity_store_review_sign_in_refused";

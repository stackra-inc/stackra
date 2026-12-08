/**
 * Stackra file contract:
 * Purpose: `STORE_REVIEW_SIGN_IN_CODE_NOT_READY`, the logger event written at error level when the review address is set but its code
 *          (the `IDENTITY_STORE_REVIEW_CODE` secret) is missing or malformed, so the path refuses everything and the
 *          store reviewers are locked out until the owner fixes the secret.
 * Boundary: a module-level constant (SCREAMING_SNAKE, ADR 0231) written through the contracts' `Logger` port, the alert
 *           path every Stackra service uses (`access_log_write_failed` is the same pattern). The fields that go with
 *           it never hold an email address, a network address or a code.
 * Runtime: isomorphic
 * Governing contract: STA-3694; ADR 0231 (snake_case machine codes); ADR 0184 (telemetry).
 */

/** Error level: the review address is set but its code is missing or malformed. */
export const STORE_REVIEW_SIGN_IN_CODE_NOT_READY = "identity_store_review_sign_in_code_not_ready";

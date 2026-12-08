/**
 * Stackra file contract:
 * Purpose: `CODE_SEND_LIMITS_UNAVAILABLE`, the logger event written at error level when the rate-limit store fails, so an emailed
 *          sign-in code send went ahead uncounted (the identity provider's own limit still holds).
 * Boundary: a module-level constant (SCREAMING_SNAKE, ADR 0231) written through the contracts' `Logger` port, the alert
 *           path every Stackra service uses (`access_log_write_failed` is the same pattern). The fields that go with
 *           it never hold an email address, a network address or a code.
 * Runtime: isomorphic
 * Governing contract: STA-3683; ADR 0231 (snake_case machine codes); ADR 0184 (telemetry).
 */

/** Error level: the rate-limit store failed and the send went ahead uncounted. */
export const CODE_SEND_LIMITS_UNAVAILABLE = "identity_code_send_limits_unavailable";

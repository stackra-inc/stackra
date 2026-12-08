/**
 * Stackra file contract:
 * Purpose: `CODE_SEND_BRAKE`, the logger event written at error level, at most once a minute while the global brake of
 *          emailed sign-in code sends holds (every send refused): point the operations alert at it.
 * Boundary: a module-level constant (SCREAMING_SNAKE, ADR 0231) written through the contracts' `Logger` port, the alert
 *           path every Stackra service uses (`access_log_write_failed` is the same pattern). The fields that go with
 *           it never hold an email address, a network address or a code.
 * Runtime: isomorphic
 * Governing contract: STA-3683; ADR 0231 (snake_case machine codes); ADR 0184 (telemetry).
 */

/** Error level: too many code sends in a minute, every send refused. */
export const CODE_SEND_BRAKE = "identity_code_send_brake";

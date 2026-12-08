/**
 * Stackra file contract:
 * Purpose: `CODE_SEND_LIMITED`, the logger event written at warn level when one emailed sign-in code send is refused by a
 *          limit; the reason (`per_address`, `per_address_day`, `per_network`, `global_brake`) is a field, never in the
 *          answer.
 * Boundary: a module-level constant (SCREAMING_SNAKE, ADR 0231) written through the contracts' `Logger` port, the alert
 *           path every Stackra service uses (`access_log_write_failed` is the same pattern). The fields that go with
 *           it never hold an email address, a network address or a code.
 * Runtime: isomorphic
 * Governing contract: STA-3683; ADR 0231 (snake_case machine codes); ADR 0184 (telemetry).
 */

/** Warn level: one code send was refused by a limit. */
export const CODE_SEND_LIMITED = "identity_code_send_limited";

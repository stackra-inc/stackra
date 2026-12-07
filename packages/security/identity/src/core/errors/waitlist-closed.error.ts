/**
 * Stackra file contract:
 * Purpose: `WaitlistClosedError`, someone tried to join the waitlist while sign-up is not in `waitlist` mode
 *          (`waitlist_closed`): sign-up is open (sign up instead) or by invitation only (STA-3546).
 * Boundary: kind `FailedPrecondition`, retryable false. Carries only the mode in force, which is public data (the
 *           `identity.signup.mode` setting is sent to clients), never the email or whether it is on the list.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (refusals); STA-3546.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The refusal of a waitlist join outside `waitlist` mode.
 *
 * @example
 * throw WaitlistClosedError.create({ mode: SignupMode.Open });
 */
export class WaitlistClosedError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {
  /** The sign-up mode in force (`open` or `invite_only`). */
  mode!: string;
}

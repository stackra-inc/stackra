/**
 * Stackra file contract:
 * Purpose: `SignupClosedError`, the sign-up gate refused a new account (`signup_closed`): sign-up is `waitlist` or
 *          `invite_only` and the email holds no admitted waitlist entry or invitation (STA-3546).
 * Boundary: kind `Forbidden`, retryable false. One refusal for every closed case, carrying only the mode, so it never
 *           says whether the email is on the waitlist, waiting or unknown. Never names the email.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (refusals); STA-3546.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The refusal of a sign-up the gate does not let through.
 *
 * @example
 * throw SignupClosedError.create({ mode: SignupMode.Waitlist });
 */
export class SignupClosedError extends Refusal({
  kind: ErrorKind.Forbidden,
  retryable: false,
}) {
  /** The sign-up mode in force, so a client can offer the waitlist or explain that sign-up is by invitation. */
  mode!: string;
}

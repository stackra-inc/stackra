/**
 * Stackra file contract:
 * Purpose: `RecipientSuppressedError` (`recipient_suppressed`), the refusal when a mail's recipient is on the
 *          suppression list (a hard bounce, a complaint, or suppressed by hand), so the provider is never called and
 *          the sending domain's reputation is kept.
 * Boundary: kind `FailedPrecondition`, never retryable as it stands: the entry must be lifted first. Details are codes
 *           only (the channel and the reason), never the address.
 * Runtime: isomorphic
 * Governing contract: ADR 0328 (refusals); ADR 0134; STA-3543.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The recipient is suppressed.
 *
 * @example
 * throw RecipientSuppressedError.create({ channel: "mail", reason: "bounced" });
 */
export class RecipientSuppressedError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {
  /** The channel the address is suppressed on. */
  channel!: string;

  /** Why it is suppressed: `bounced`, `complained` or `manual`. */
  reason!: string;
}

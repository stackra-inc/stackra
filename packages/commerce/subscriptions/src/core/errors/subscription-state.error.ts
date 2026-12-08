/**
 * Stackra file contract:
 * Purpose: `SubscriptionStateError`, the refusal of a change the subscription's state does not allow: pausing a
 *          subscription that is not active, changing the plan of a canceled one, paying one that owes nothing.
 * Boundary: a refusal (`failed_precondition`); code `subscription_state`, derived from the class name; `status` is the
 *           state it is in. The text is `subscriptions::errors.subscription_state.message`.
 * Runtime: isomorphic
 * Governing contract: STA-3541; ADR 0140 (envelope and kinds); ADR 0328 (`create`).
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * Thrown by `SubscriptionService`.
 *
 * @example
 * throw SubscriptionStateError.create({ status: subscription.status });
 */
export class SubscriptionStateError extends Refusal({
  kind: ErrorKind.FailedPrecondition,
  retryable: false,
}) {
  /** The state the subscription is in. */
  status!: string;
}

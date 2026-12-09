/**
 * Stackra file contract:
 * Purpose: `StepUpRetryOptions`, how `retryAfterStepUp` sends: the idempotency key both sends carry, and how it tells a
 *          refusal that asks for a step-up.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3799 (confirm, then retry).
 */

/** How `retryAfterStepUp` sends. */
export interface StepUpRetryOptions {
  /** The idempotency key the first send and the retry both carry. Defaults to `crypto.randomUUID()`. */
  readonly idempotencyKey?: string | undefined;
  /** Whether a refusal asks for a step-up. Defaults to `isStepUpRefusal` (the `step_up_required` code). */
  readonly isStepUpRequired?: ((error: unknown) => boolean) | undefined;
}

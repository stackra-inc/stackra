/**
 * Stackra file contract:
 * Purpose: `retryAfterStepUp(send, confirm, options)`, confirm then retry: it sends a request with an idempotency key;
 *          when the server refuses it for a step-up, it asks the person to confirm it is them (`confirm`, usually a
 *          IdentityCheckDialog through `useStepUpPrompt`) and, once they have, sends it again with the same key, so the server
 *          runs the action once. Any other refusal, or a person who gives up, rejects with the original refusal.
 * Boundary: pure orchestration: the request, the key's header and the dialog are the caller's. It retries once.
 * Runtime: isomorphic
 * Governing contract: ADR 0140 (error envelope); STA-3799 (confirm, then retry with the same idempotency key).
 */
import type { StepUpRetryOptions } from "#contracts/types/step-up-retry-options.type";
import { isStepUpRefusal } from "#core/functions/is-step-up-refusal.function";

/**
 * Sends, and after a step-up refusal confirms the person and sends again with the same idempotency key.
 * @example
 * await retryAfterStepUp((key) => api.refund({ id }, { idempotencyKey: key }), stepUp.prompt);
 */
export async function retryAfterStepUp<TResult>(
  send: (idempotencyKey: string) => Promise<TResult>,
  confirm: () => Promise<boolean> | boolean,
  {
    idempotencyKey = globalThis.crypto.randomUUID(),
    isStepUpRequired = isStepUpRefusal,
  }: StepUpRetryOptions = {},
): Promise<TResult> {
  try {
    return await send(idempotencyKey);
  } catch (error) {
    if (!isStepUpRequired(error) || !(await confirm())) throw error;
    return send(idempotencyKey);
  }
}

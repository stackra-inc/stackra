/**
 * Stackra file contract:
 * Purpose: `retryDecision`, the one rule every background deliverer (the queue's job runner, the outbox relay, the
 *          Workers queue entry and its consumers, the workflow engine) follows after a failed attempt: a refusal that
 *          says it is not retryable ends the work at once; any other error, an unknown one included, is retried while
 *          attempts remain; work that failed for good is dead-lettered, or dropped when its owner keeps no dead letter.
 * Boundary: pure. It decides; the caller records the decision in its own store and logs it. A guard test
 *           (tools/scripts/__tests__/retry-decision-guard.test.mjs) refuses a hand-rolled copy of the rule in the
 *           runtime packages.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 1; 2026-12-09 amendment, STA-3965); ADR 0140 (a refusal's `retryable`).
 */
import { RetryDecision } from "#core/enums/retry-decision.enum";
import { isRefusal } from "#core/functions/is-refusal.function";
import type { RetryPlan } from "#core/types/retry-plan.type";

/**
 * What to do after `attempt` (1 for the first) failed with `error`.
 *
 * @example
 * const decision = retryDecision(error, job.attempts, { maxAttempts: plan.retries + 1, deadLetter: plan.deadLetter });
 * if (decision === RetryDecision.Retry) await driver.retry(job.id, retryAt, failureOf(error));
 */
export function retryDecision(error: unknown, attempt: number, plan: RetryPlan): RetryDecision {
  const retryable = !isRefusal(error) || error.retryable;
  if (retryable && attempt < plan.maxAttempts) return RetryDecision.Retry;
  return plan.deadLetter === false ? RetryDecision.Drop : RetryDecision.DeadLetter;
}

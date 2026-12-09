/**
 * Stackra file contract:
 * Purpose: `answerRefusal(refusal, correlationId?)`, the HTTP answer of a refusal: RFC 9457 problem details
 *          (`application/problem+json`) from the one error table (`problemOf`: its kind's status and title, the docs
 *          link of its code as `type`, its ADR 0140 envelope with the call's correlation id as extension members); a
 *          `RateLimitedError` also carries `rateLimitHeaders` (`Retry-After`, `RateLimit-*`) and an
 *          `IdempotencyKeyInProgressError` `Retry-After: 1`.
 * Boundary: pure. It never reports: a refusal is an answer, not a fault. The body says only what the refusal's
 *           class declares (code, kind, category, retry flag, details, field errors) and the kind's fixed title,
 *           never a message or a stack.
 * Runtime: node
 * Governing contract: ADR 0232 (amendment of 2026-12-09: problem details from one table); ADR 0140 (decisions 1 to
 *                     3); ADR 0217 (decision 2: the `RateLimit-*` headers); ADR 0138 (the idempotency key in
 *                     progress).
 */
import {
  IdempotencyKeyInProgressError,
  isRefusal,
  problemOf,
  problemResponse,
  RateLimitedError,
  rateLimitHeaders,
} from "@stackra/errors";
import type { Refusal } from "@stackra/errors";

/** The headers a refusal asks the client to honour before it retries. */
function retryHeaders(refusal: Refusal): Record<string, string> {
  if (isRefusal(refusal, RateLimitedError)) return rateLimitHeaders(refusal);
  // the first call with this key is still running: ask the client to retry shortly
  if (isRefusal(refusal, IdempotencyKeyInProgressError)) return { "Retry-After": "1" };
  return {};
}

/**
 * The answer of `refusal`.
 *
 * @example
 * answerRefusal(OrderLockedError.create(), "req-7f3a");
 * // 409 application/problem+json { type: ".../customers/problems#order_locked", title: "Conflict", status: 409,
 * //   code: "order_locked", kind: "conflict", category: "conflict", retryable: false, correlationId: "req-7f3a" }
 */
export function answerRefusal(refusal: Refusal, correlationId?: string): Response {
  return problemResponse(problemOf(refusal, correlationId === undefined ? {} : { correlationId }), {
    headers: retryHeaders(refusal),
  });
}

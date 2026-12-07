/**
 * Stackra file contract:
 * Purpose: `actionRateLimitBucket`, the token bucket of an action's own `rateLimit`: `max` calls held and refilled over
 *          `windowSeconds` for the window form, `perMinute` held and refilled over sixty seconds for the shorthand, so
 *          `{ perMinute: n }` and `{ max: n, windowSeconds: 60 }` give the same bucket (STA-3604).
 * Boundary: pure; it reads a limit `Action()` already checked (whole numbers from 1, one form). The store takes the
 *           bucket as it is, so the window reaches it as a refill rate and nothing assumes sixty seconds: a refused
 *           call's `retryAfterMs` is the time to the next token, about `windowSeconds / max` seconds for an empty
 *           bucket (twelve minutes for five an hour). Internal to the pipeline.
 * Runtime: isomorphic
 * Governing contract: ADR 0217 (decision 2: token buckets enforced in the pipeline); STA-3604; STA-1477
 *                     (`retryAfterMs`).
 */
import type { RateLimitBucket } from "#contracts/types/rate-limit-bucket.type";
import type { ActionRateLimit } from "#core/types/action-rate-limit.type";

/** The seconds of the shorthand's window. */
const MINUTE = 60;

/**
 * The bucket of `limit`.
 *
 * @param limit - an action's own `rateLimit`, in either form.
 * @returns how many calls it holds and how fast it refills.
 * @example
 * actionRateLimitBucket({ perMinute: 20 }); // { capacity: 20, tokensPerSecond: 1 / 3 }
 * actionRateLimitBucket({ max: 5, windowSeconds: 3600 }); // { capacity: 5, tokensPerSecond: 5 / 3600 }
 */
export function actionRateLimitBucket(limit: ActionRateLimit): RateLimitBucket {
  if (limit.perMinute !== undefined)
    return { capacity: limit.perMinute, tokensPerSecond: limit.perMinute / MINUTE };
  return { capacity: limit.max, tokensPerSecond: limit.max / limit.windowSeconds };
}

/**
 * Stackra file contract:
 * Purpose: `ActionRateLimit`, an action's `rateLimit` option: how many calls one caller, or one tenant, may make in a
 *          window. Two forms: the per-minute shorthand `{ perMinute }` (unchanged since 0.1), and the window form
 *          `{ max, windowSeconds }` for any other window (`{ max: 5, windowSeconds: 3600 }` is five an hour, STA-3604).
 * Boundary: a type only. The pipeline's rate-limit step keeps one token bucket per action and caller (or tenant) in the
 *           `RateLimitStore`, on top of the API area's bucket from `RateLimitConfig`; `actionRateLimitBucket` turns
 *           either form into the bucket (`max` held, refilled over `windowSeconds`), so `{ perMinute: n }` and
 *           `{ max: n, windowSeconds: 60 }` are the same bucket. A form never mixes with the other: the `never`
 *           members make `{ perMinute, max }` a type error, and `Action()` refuses it at run time too. `by` is
 *           `"principal"` when absent (each caller has its own bucket), as it always was.
 * Runtime: isomorphic
 * Governing contract: ADR 0217 (decision 2: token buckets enforced in the pipeline); STA-3604.
 */

/**
 * An action's own rate limit.
 *
 * @example
 * rateLimit: { perMinute: 20 } // twenty a minute for each caller
 * rateLimit: { max: 5, windowSeconds: 3600, by: "principal" } // five an hour for each caller
 * rateLimit: { max: 1000, windowSeconds: 86_400, by: "tenant" } // a thousand a day for the whole tenant
 */
export type ActionRateLimit =
  | {
      /** Calls per minute; also the most calls allowed at once. A whole number from 1. */
      readonly perMinute: number;

      /** Not with `perMinute`: the window form's maximum. */
      readonly max?: never;

      /** Not with `perMinute`: the window form's length. */
      readonly windowSeconds?: never;

      /** Who shares the bucket: each principal (the default) or the whole tenant. */
      readonly by?: "principal" | "tenant";
    }
  | {
      /** Calls allowed in one window; also the most calls allowed at once. A whole number from 1. */
      readonly max: number;

      /** The window's length in seconds (`3600` is an hour); the bucket refills `max` calls over it. From 1. */
      readonly windowSeconds: number;

      /** Not with `max`: the shorthand form's rate. */
      readonly perMinute?: never;

      /** Who shares the bucket: each principal (the default) or the whole tenant. */
      readonly by?: "principal" | "tenant";
    };

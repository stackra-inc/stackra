/**
 * Stackra file contract:
 * Purpose: `RateLimiter`: a Workers rate limiting binding (`ratelimits` in wrangler.jsonc, STA-3976 F5).
 * Boundary: types only. Each interface is a subset of the platform's; never add a member the Worker does not call. The
 *           limits themselves (requests per period) are wrangler.jsonc configuration, never code.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 19, as amended 2026-12-09).
 */

/** A Workers rate limiting binding: one counter per key, per data centre. */
export interface RateLimiter {
  /** Counts one request for `key`; `success` is false once the key is over its limit for the period. */
  limit: (options: { readonly key: string }) => Promise<{ readonly success: boolean }>;
}

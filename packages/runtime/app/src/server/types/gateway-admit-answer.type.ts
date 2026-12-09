/**
 * Stackra file contract:
 * Purpose: `GatewayAdmitAnswer`, a service's 200 answer to a product API gateway's admission request (STA-3827): the
 *          verified caller (when credentials were sent), the first rate limit that refused the call with how long to
 *          wait, and whether a limit could not be counted (no `RateLimitStore` bound, or one that failed: the call
 *          is let through and the gateway logs it).
 * Boundary: a type only. A refused credential is not this shape: it is a 401 `request_refused` envelope.
 * Runtime: node
 * Governing contract: ADR 0209 (amendment of 2026-12-09); ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import type { GatewayVouchedCall } from "#server/types/gateway-vouched-call.type";

/** A service's admission of one gateway call. */
export interface GatewayAdmitAnswer {
  /** The verified caller; absent when no credential was sent. */
  readonly caller?: GatewayVouchedCall;

  /** The rate limit that refused the call; absent when every limit allowed it. */
  readonly limited?: {
    /** The refusing limit's key. */
    readonly key: string;
    /** Its capacity, for the `RateLimit-Limit` header. */
    readonly capacity: number;
    /** Milliseconds until a token is free. */
    readonly retryAfterMs: number;
  };

  /** True when a limit could not be counted, so the call was let through. */
  readonly degraded?: boolean;
}

/**
 * Stackra file contract:
 * Purpose: `GatewayAdmitLimit`, one rate limit a product's API gateway asks a service to apply to a call before it
 *          forwards it (STA-3827): the limit's key (the gateway route or endpoint it is declared on), its token bucket,
 *          whether it counts per verified caller, and the client address it counts by otherwise.
 * Boundary: a type only. The bucket is the `RateLimitStore` port's (`capacity`, `tokensPerSecond`), so the service's
 *           bound driver (memory, valkey, postgres) holds the count.
 * Runtime: node
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */

/** One rate limit of a gateway call. */
export interface GatewayAdmitLimit {
  /** The limit's key, as the gateway names it (`billing:POST /invoices`). */
  readonly key: string;

  /** The most calls the bucket holds; a full bucket allows this many at once. */
  readonly capacity: number;

  /** Tokens added per second, up to `capacity`. */
  readonly tokensPerSecond: number;

  /** True to count per verified caller; an anonymous call is still counted by `client`. */
  readonly perCaller: boolean;

  /** The client address the gateway saw (`cf-connecting-ip`), or `unknown`. */
  readonly client: string;
}

/**
 * Stackra file contract:
 * Purpose: `GatewayWorkerLimits`, one limit set of a product's API gateway (STA-3827): the body cap and the rate limit
 *          the gateway applies to a route, from its endpoint's set, else its service's, else the gateway's.
 * Boundary: a type only; `GatewayWorkerPlan` carries it on each level.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */

/** One limit set: a body cap and a rate limit, each optional. */
export interface GatewayWorkerLimits {
  /** The largest request body, in bytes; a larger one is answered 413 before any service is called. */
  readonly bodyBytes?: number | undefined;
  /** A token bucket: `requests` calls per `windowSeconds`, counted per verified caller or per client address. */
  readonly rateLimit?:
    | {
        readonly requests: number;
        readonly windowSeconds: number;
        readonly per: "caller" | "client";
      }
    | undefined;
}

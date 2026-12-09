/**
 * Stackra file contract:
 * Purpose: `GatewayPlanLimits`, one limit set of the product's API gateway (STA-3827): the body cap and the rate limit
 *          of `gateway.requestLimits`, `gateway.routes.<key>.requestLimits` or one of its `endpoints`, as the plan
 *          carries it to gen.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */

/** One limit set: a body cap and a rate limit, each optional. */
export type GatewayPlanLimits = {
  /** The largest request body in bytes. */
  readonly bodyBytes?: number | undefined;
  /** `requests` calls per `windowSeconds`, per verified caller or per client address. */
  readonly rateLimit?:
    | {
        readonly requests: number;
        readonly windowSeconds: number;
        readonly per: "caller" | "client";
      }
    | undefined;
};

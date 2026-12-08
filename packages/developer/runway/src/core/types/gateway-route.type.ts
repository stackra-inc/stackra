/**
 * Stackra file contract:
 * Purpose: `GatewayRoute`, one service the product's API gateway reaches (`gatewayRoutesOf`): the member key and the
 *          mount its paths sit under on the API host.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */

/** One routed service of the gateway. */
export type GatewayRoute = {
  /** The member key under `targets.cloudflare-workers.members`. */
  readonly member: string;
  /** The path prefix on the API host (`/billing`), stripped before the service sees the path; `/` for none. */
  readonly mount: string;
};

/**
 * Stackra file contract:
 * Purpose: `GatewayWorkerPlan`, what gen writes a product's API gateway from (STA-3827): each routed service with its
 *          member key, its mount on the API host, the service binding the gateway calls it through, its probe paths
 *          and its HTTP routes (method, path, endpoint, anonymous: the `routes` of its Workers facts).
 * Boundary: a type only. Runway builds the same shape from runway.yaml and each service's facts (`GatewayPlan`); the
 *           CLI hands it over, since Runway never imports gen.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */

/** The routed services of a gateway, in member order. */
export interface GatewayWorkerPlan {
  /** Each routed service, in member order: what the gateway module is written from. */
  readonly services: readonly {
    /** The member key (`billing`). */
    readonly member: string;
    /** The path prefix on the API host (`/billing`), stripped before the service sees the path; `/` for none. */
    readonly mount: string;
    /** The service binding the gateway calls it through (`SVC_BILLING`). */
    readonly binding: string;
    /** Its liveness and readiness paths. */
    readonly probes: { readonly health: string; readonly ready: string };
    /** Its HTTP routes, as its own route table matches them. */
    readonly routes: readonly {
      readonly method: string;
      readonly path: string;
      readonly endpoint: string;
      readonly anonymous: boolean;
    }[];
  }[];
}

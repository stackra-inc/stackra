/**
 * Stackra file contract:
 * Purpose: `GatewayWorkerPlan`, what gen writes a product's API gateway from (STA-3827): each routed service with its
 *          member key, its mount on the API host, the service binding the gateway calls it through, its probe paths,
 *          its HTTP routes (method, path, endpoint, anonymous: the `routes` of its Workers facts) and its limits; and
 *          the gateway's own policy, as Encore's gateway applies it on the Node target: how it authenticates
 *          (`auth`), what it measures and logs (`telemetry`), how it answers browsers (`cors`) and the limits every
 *          route has unless its service or endpoint says otherwise (`limits`).
 * Boundary: a type only. Runway builds the same shape from runway.yaml and each service's facts (`GatewayPlan`); the
 *           CLI hands it over, since Runway never imports gen. Every policy key is optional, and a plan without them
 *           writes the gateway of the first phase (credentials passed through, no CORS, no limits, telemetry on with
 *           nothing sent until a collector is set). No environment's value is here: the allowed origins and the
 *           collector come from the deploy config's vars, the signing key from its secrets.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of 2026-12-09: auth at the gateway);
 *                     STA-3827.
 */
import type { GatewayWorkerLimits } from "#core/types/gateway-worker-limits.type";

/** The routed services of a gateway, in member order, and the gateway's policy. */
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
    /** The limits of every route of the service, over the gateway's. */
    readonly limits?: GatewayWorkerLimits;
    /** The limits of single routes, keyed `<METHOD> <path>` as the service's table writes them, over the service's. */
    readonly endpoints?: Readonly<Record<string, GatewayWorkerLimits>>;
  }[];
  /**
   * How the gateway authenticates: `passthrough` (the default) hands the credentials to each service untouched;
   * `verify` has the `verifier` member's `CallAuthenticator` verify them once and signs the verified caller onto
   * the call, answering 401 for a protected route with no credential or a refused one.
   */
  readonly auth?: { readonly mode: "passthrough" | "verify"; readonly verifier: string };
  /** What the gateway records for every request: metrics and spans over OTLP, one structured log line. */
  readonly telemetry?: {
    /** Per-endpoint request count, latency histogram and error count, sent when a collector is set. */
    readonly metrics: boolean;
    /** One span per request, continuing the caller's W3C trace, sent when a collector is set. */
    readonly traces: boolean;
    /** One JSON log line per request (Workers Logs), with no credential, body or query. */
    readonly logs: boolean;
    /** The share of successful requests logged (0 to 1); a 4xx or 5xx is always logged. */
    readonly logSampleRate: number;
  };
  /** The CORS answer, when the environment allows origins (its `STACKRA_GATEWAY_CORS_ORIGINS` var). */
  readonly cors?: {
    readonly methods: readonly string[];
    readonly headers: readonly string[];
    readonly exposeHeaders: readonly string[];
    readonly credentials: boolean;
    readonly maxAgeSeconds: number;
  };
  /** The limits of every route, unless its service or endpoint sets its own. */
  readonly limits?: GatewayWorkerLimits;
}

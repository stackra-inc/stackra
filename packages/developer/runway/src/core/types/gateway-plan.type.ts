/**
 * Stackra file contract:
 * Purpose: `GatewayPlan`, what the product's API gateway is written from (STA-3827, `gatewayPlanOf`): each routed
 *          service with its member key, mount, service binding name, probe paths, HTTP routes (from its Workers
 *          facts) and limits, and the gateway's policy from runway.yaml (`auth`, `telemetry`, `cors`, `limits`).
 *          Runway hands it to the injected `GatewayExporter` (gen's `emitGatewayWorker` takes the same shape).
 * Boundary: a type only; no environment's value (the allowed origins and the collector go into the deploy config's
 *           vars, the signing key and the collector's headers into its secrets).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of 2026-12-09); STA-3827.
 */
import type { GatewayPlanLimits } from "#core/types/gateway-plan-limits.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** The routed services of a gateway, in member order, and its policy. */
export type GatewayPlan = {
  /** Each routed service, in member order: what the gateway module is written from. */
  readonly services: readonly {
    /** The member key (`billing`). */
    readonly member: string;
    /** The path prefix on the API host (`/billing`); `/` for none. */
    readonly mount: string;
    /** The service binding the gateway calls it through (`SVC_BILLING`). */
    readonly binding: string;
    /** Its liveness and readiness paths. */
    readonly probes: WorkerBuildFacts["probes"];
    /** Its HTTP routes, as its own route table matches them. */
    readonly routes: NonNullable<WorkerBuildFacts["routes"]>;
    /** The limits of all its routes, when its `gateway.routes` entry sets them. */
    readonly limits?: GatewayPlanLimits;
    /** The limits of single routes, keyed `<METHOD> <path>`. */
    readonly endpoints?: Readonly<Record<string, GatewayPlanLimits>>;
  }[];
  /** `passthrough` or `verify`, and the routed member whose authenticator verifies. */
  readonly auth: { readonly mode: "passthrough" | "verify"; readonly verifier: string };
  /** What the gateway records per request. */
  readonly telemetry: {
    readonly metrics: boolean;
    readonly traces: boolean;
    readonly logs: boolean;
    readonly logSampleRate: number;
  };
  /** The CORS answer, applied where the environment allows origins. */
  readonly cors: {
    readonly methods: readonly string[];
    readonly headers: readonly string[];
    readonly exposeHeaders: readonly string[];
    readonly credentials: boolean;
    readonly maxAgeSeconds: number;
  };
  /** The limits of every route. */
  readonly limits: GatewayPlanLimits;
};

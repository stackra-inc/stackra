/**
 * Stackra file contract:
 * Purpose: `GatewayPlan`, what the product's API gateway is written from (STA-3827, `gatewayPlanOf`): each routed
 *          service with its member key, mount, service binding name, probe paths and HTTP routes (from its Workers
 *          facts). Runway hands it to the injected `GatewayExporter` (gen's `emitGatewayWorker` takes the same shape).
 * Boundary: a type only; no environment's names (those go into the deploy config).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

/** The routed services of a gateway, in member order. */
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
  }[];
};

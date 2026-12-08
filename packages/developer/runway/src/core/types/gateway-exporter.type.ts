/**
 * Stackra file contract:
 * Purpose: `GatewayExporter`, how Runway asks gen to write the product's API gateway Worker (STA-3827): gen writes its
 *          module at `WORKER_GATEWAY.files.entry` below the repository root from the plan. The CLI injects gen's
 *          implementation (`emitGatewayWorker`), as it injects the Workers service exporter, because Runway never
 *          imports gen.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import type { GatewayPlan } from "#core/types/gateway-plan.type";

/**
 * Writes the gateway module of `plan` under `root`.
 *
 * @param root - the repository root.
 * @param plan - the routed services with their routes.
 */
export type GatewayExporter = (root: string, plan: GatewayPlan) => Promise<void>;

/**
 * Stackra file contract:
 * Purpose: `CloudflareResourcesReport`, what `provisionCloudflareResources` did for one environment: each planned
 *          resource's outcome (`CloudflareResourceOutcome`) and the deploy job variables the Workers deploy reads (a bucket's name, a namespace's id).
 * Boundary: a type only; names and ids, never a secret.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 4); STA-3856.
 */
import type { CloudflareResourceOutcome } from "#node/types/cloudflare-resource-outcome.type";

/** The outcome of one `runway resources` run. */
export interface CloudflareResourcesReport {
  /** The runway environment. */
  readonly environment: string;
  /** Every planned resource, in plan order. */
  readonly resources: readonly CloudflareResourceOutcome[];
  /** Deploy job variables: each bucket variable with its name, each KV variable with its id (when known). */
  readonly variables: Readonly<Record<string, string>>;
}

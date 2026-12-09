/**
 * Stackra file contract:
 * Purpose: `CloudflareResourcePlan`, every account resource (queues and their dead letter queues, R2 buckets, KV
 *          namespaces) a product's Worker members declare in one environment: what `provisionCloudflareResources`
 *          ensures, and what `stackra runway up` (G7) hands it.
 * Boundary: a type only; names only, never a value. Each resource appears once, however many members bind it.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 3 and 4); STA-3856.
 */
import type { CloudflareResourceSpec } from "#core/types/cloudflare-resource-spec.type";

/** The account resources of one environment. */
export interface CloudflareResourcePlan {
  /** The runway environment (`staging`). */
  readonly environment: string;
  /** Queues first, then buckets, then KV namespaces, each kind in runway.yaml member order. */
  readonly resources: readonly CloudflareResourceSpec[];
}

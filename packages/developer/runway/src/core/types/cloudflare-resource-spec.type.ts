/**
 * Stackra file contract:
 * Purpose: `CloudflareResourceSpec`, one account resource a product's Worker members declare in one environment, as
 *          `cloudflareResourcePlanOf` plans it: its kind, its name (a queue or bucket name, a KV namespace title), the
 *          members that bind it, and the deploy job variables that must hold its bucket name or namespace id.
 * Boundary: a type only; names and variable names, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 3 and 4); ADR 0173 (names in git); STA-3856.
 */
import type { CloudflareResourceKind } from "#core/enums/cloudflare-resource-kind.enum";

/** One planned account resource. */
export interface CloudflareResourceSpec {
  /** Queue, bucket or KV namespace. */
  readonly kind: CloudflareResourceKind;
  /** The queue name, bucket name or KV namespace title, already rendered for the environment. */
  readonly name: string;
  /** The runway members that bind it, in runway.yaml order (a queue may have a producer and a consumer member). */
  readonly members: readonly string[];
  /**
   * The deploy job variables the Workers deploy reads this resource from: a bucket's name or a KV namespace's id
   * (`service.buckets`, `service.kv`, or a hand-written member's `ids`). Empty for a queue, which binds by name.
   */
  readonly variables: readonly string[];
  /** True for a consumed queue's dead letter queue, so the plan can say so. */
  readonly deadLetter?: boolean;
}

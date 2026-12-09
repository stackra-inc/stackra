/**
 * Stackra file contract:
 * Purpose: `CloudflareResourceKind`, the account resources `runway resources` creates for a product's Worker members
 *          (STA-3856, plan gap G5): a Cloudflare Queue (dead letter queues included), an R2 bucket and a Workers KV
 *          namespace.
 * Boundary: an `Enum.of` value plus the type of the same name. Hyperdrive is not here: `runway data apply` owns it
 *           (ADR 0544 decision 3).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 3 and 4: the account resources of a Workers service); STA-3856.
 */
import { Enum } from "@stackra/contracts";

/** One case per account resource `runway resources` ensures. */
export const CloudflareResourceKind = Enum.of({
  /** A Cloudflare Queue, by name; a consumed queue's dead letter queue is one too. */
  Queue: "queue",
  /** An R2 bucket, by name. */
  Bucket: "bucket",
  /** A Workers KV namespace, by title; Cloudflare gives it its id. */
  Kv: "kv",
});

/** One of the kinds above. */
export type CloudflareResourceKind = Enum.Value<typeof CloudflareResourceKind>;

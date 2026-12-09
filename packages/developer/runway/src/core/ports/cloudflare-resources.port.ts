/**
 * Stackra file contract:
 * Purpose: the `CloudflareResources` port: the Cloudflare account resources a product's Worker members bind, which
 *          `runway resources apply` creates when missing (STA-3856, plan gap G5): Queues, R2 buckets and Workers KV
 *          namespaces. Each kind is listed and created; nothing else.
 * Boundary: an abstract class that is its own token. There is deliberately no delete, rename or update: Runway never
 *           removes an account resource (a queue holds undelivered messages, a bucket and a namespace hold data), so a
 *           resource a runway stops declaring stays until a person removes it. The names and ids answered are not
 *           secrets. Drivers: `cloudflare-api` and `memory` in `@stackra/runway/node`.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 3 and 4); ADR 0544 (decision 3, the Hyperdrive port this mirrors); ADR 0263
 *                     (ports and drivers); STA-3856.
 */
import { Port } from "@stackra/contracts";

import type { KvNamespaceRef } from "#core/types/kv-namespace-ref.type";

/** The port that lists and creates Cloudflare Queues, R2 buckets and KV namespaces in one account. */
export abstract class CloudflareResources extends Port {
  /** The driver's name (`cloudflare-api`, `memory`). */
  abstract readonly driver: string;

  /** The name of every queue in the account. */
  abstract listQueues(): Promise<readonly string[]>;

  /** Creates the queue `name`; the caller has checked it is missing. */
  abstract createQueue(name: string): Promise<void>;

  /** The name of every R2 bucket in the account. */
  abstract listBuckets(): Promise<readonly string[]>;

  /** Creates the R2 bucket `name`; the caller has checked it is missing. */
  abstract createBucket(name: string): Promise<void>;

  /** Every KV namespace in the account, with its id and title. */
  abstract listKvNamespaces(): Promise<readonly KvNamespaceRef[]>;

  /** Creates a KV namespace titled `title` and answers its id; the caller has checked the title is free. */
  abstract createKvNamespace(title: string): Promise<KvNamespaceRef>;
}

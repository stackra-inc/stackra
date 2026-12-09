/**
 * Stackra file contract:
 * Purpose: `MemoryCloudflareResourcesDriver`, the `memory` driver of the `CloudflareResources` port (STA-3856): an
 *          account's queues, R2 buckets and KV namespaces in memory, for unit tests and dry runs.
 * Boundary: no network. Ids are `kv-<n>`. A test may seed `queues`, `buckets` or `namespaces` (two namespaces with one
 *           title included, to exercise the ambiguity refusal) and read `calls` to see what was created. Like the port,
 *           it has no delete.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3 and 4); ADR 0263; STA-3856.
 */
import { Driver } from "@stackra/container";

import { CloudflareResources } from "#core/ports/cloudflare-resources.port";
import type { KvNamespaceRef } from "#core/types/kv-namespace-ref.type";

/**
 * An account's queues, buckets and KV namespaces in memory.
 *
 * @example
 * const account = new MemoryCloudflareResourcesDriver();
 * await account.createQueue("staging-identity-events");
 * account.calls; // ["create queue staging-identity-events"]
 */
export class MemoryCloudflareResourcesDriver extends Driver(CloudflareResources) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** The names of the queues the account holds, seeded by a test or created by `createQueue`. */
  readonly queues = new Set<string>();

  /** The names of the R2 buckets the account holds, seeded by a test or created by `createBucket`. */
  readonly buckets = new Set<string>();

  /** KV namespaces, in creation order (a title may repeat when a test seeds it so). */
  readonly namespaces: KvNamespaceRef[] = [];

  /** Every create call, in order (`create queue <name>`, `create bucket <name>`, `create kv <title>`). */
  readonly calls: string[] = [];

  /** The queue names. */
  override async listQueues(): Promise<readonly string[]> {
    return [...this.queues];
  }

  /** Adds the queue. */
  override async createQueue(name: string): Promise<void> {
    this.calls.push(`create queue ${name}`);
    this.queues.add(name);
  }

  /** The bucket names. */
  override async listBuckets(): Promise<readonly string[]> {
    return [...this.buckets];
  }

  /** Adds the bucket. */
  override async createBucket(name: string): Promise<void> {
    this.calls.push(`create bucket ${name}`);
    this.buckets.add(name);
  }

  /** Every KV namespace the account holds, in creation order. */
  override async listKvNamespaces(): Promise<readonly KvNamespaceRef[]> {
    return [...this.namespaces];
  }

  /** Adds a namespace with the next id. */
  override async createKvNamespace(title: string): Promise<KvNamespaceRef> {
    this.calls.push(`create kv ${title}`);
    const created = { id: `kv-${this.namespaces.length + 1}`, title };
    this.namespaces.push(created);
    return created;
  }
}

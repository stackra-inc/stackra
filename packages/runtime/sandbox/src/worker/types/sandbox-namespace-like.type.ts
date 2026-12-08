/**
 * Stackra file contract:
 * Purpose: `SandboxNamespaceLike`, the Durable Object binding of the container sandbox class as the
 *          `cloudflare_containers` driver reads it: a namespace that names an object by key and hands its RPC stub.
 * Boundary: a type only, structurally a subset of the runtime's `DurableObjectNamespace`.
 * Runtime: worker
 * Governing contract: ADR 0543 (decision 3); ADR 0542.
 */
import type { CloudflareSandboxStubLike } from "#worker/types/cloudflare-sandbox-stub-like.type";

/** The sandbox class's Durable Object binding. */
export interface SandboxNamespaceLike {
  /** The id of the object named `name`. */
  readonly idFromName: (name: string) => unknown;
  /** The RPC stub of the object with `id`. */
  readonly get: (id: unknown) => CloudflareSandboxStubLike;
}

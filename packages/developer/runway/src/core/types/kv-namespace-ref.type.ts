/**
 * Stackra file contract:
 * Purpose: `KvNamespaceRef`, one Workers KV namespace as the `CloudflareResources` port answers it: the id Cloudflare
 *          gave it and the title it was created with.
 * Boundary: a type only. Neither field is a secret: the id is what a Worker's `kv_namespaces` binding names.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 3); STA-3856.
 */

/** One KV namespace. */
export interface KvNamespaceRef {
  /** Cloudflare's id of the namespace (32 hex characters). */
  readonly id: string;
  /** The title it was created with (`identity-staging-login-directory`). */
  readonly title: string;
}

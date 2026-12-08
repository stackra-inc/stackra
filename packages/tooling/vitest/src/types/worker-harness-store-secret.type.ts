/**
 * Stackra file contract:
 * Purpose: `WorkerHarnessStoreSecret`, one Cloudflare Secrets Store binding a `worker` tier Worker reads: the store and
 *          the secret name it binds (as wrangler's `secrets_store_secrets` names them) and, for a test, the value the
 *          harness writes into Miniflare's local store before the first request.
 * Boundary: a type only. The value is a test's own throwaway material: it stays in the local Miniflare store and never
 *           reaches Cloudflare. A binding with no value reads as a missing secret, as an unset store secret does.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 10 and 11; consequences: Secrets Store); ADR 0188 (amendment of 2026-12-08).
 */

/** One Secrets Store binding of a harness Worker. */
export interface WorkerHarnessStoreSecret {
  /** The Secrets Store id (any string locally). */
  readonly storeId: string;

  /** The secret's name in the store. */
  readonly secretName: string;

  /** The value the harness puts in the local store; leave it out for a secret the store does not hold. */
  readonly value?: string | undefined;
}

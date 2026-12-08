/**
 * Stackra file contract:
 * Purpose: `SnapshotBucketLike`, the R2 bucket binding the `cloudflare_containers` driver keeps snapshots in: `put` a
 *          tarball with its owner as custom metadata, `get` it back.
 * Boundary: a type only, structurally a subset of the runtime's `R2Bucket`. The bucket is created in the tenant
 *           region's jurisdiction and encrypted at rest (ADR 0543 decision 7); that is the deployment's.
 * Runtime: worker
 * Governing contract: ADR 0543 (decisions 2 and 7); ADR 0542.
 */

/** The snapshot bucket. */
export interface SnapshotBucketLike {
  /** Stores `value` under `key`. */
  readonly put: (
    key: string,
    value: Uint8Array,
    options?: { readonly customMetadata?: Readonly<Record<string, string>> },
  ) => Promise<unknown>;

  /** The object under `key`, or `null`. */
  readonly get: (key: string) => Promise<{
    readonly arrayBuffer: () => Promise<ArrayBuffer>;
    readonly customMetadata?: Readonly<Record<string, string>>;
  } | null>;
}

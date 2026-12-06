/**
 * Stackra file contract:
 * Purpose: `R2BucketLike`, an R2 bucket binding as @stackra/filesystem reads it: `get`, `head`, `put`, `delete`,
 *          `list` and `createMultipartUpload`.
 * Boundary: a type only, structurally a subset of the runtime's own `R2Bucket`, so this package needs no Workers type
 *           package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0413 (streamed writes).
 */
import type { R2MultipartUploadLike } from "#worker/types/r2-multipart-upload-like.type";
import type { R2ObjectLike } from "#worker/types/r2-object-like.type";

/** An R2 bucket binding. */
export interface R2BucketLike {
  /** The object and its body, or `null` when the key holds none. */
  readonly get: (
    key: string,
  ) => Promise<(R2ObjectLike & { readonly body: ReadableStream<Uint8Array> }) | null>;
  /** The object's metadata without its body, or `null`. */
  readonly head: (key: string) => Promise<R2ObjectLike | null>;
  /** Writes `value` under `key`; a `ReadableStream` must have a known length (R2's rule), so streams go multipart. */
  readonly put: (
    key: string,
    value: ReadableStream<Uint8Array> | Uint8Array | string,
    options?: { readonly httpMetadata?: { readonly contentType?: string } },
  ) => Promise<R2ObjectLike | null>;
  /** Deletes one key or many. */
  readonly delete: (keys: string | readonly string[]) => Promise<void>;
  /** One page of keys under `prefix`, continued with `cursor` while `truncated`. */
  readonly list: (options?: { readonly prefix?: string; readonly cursor?: string }) => Promise<{
    readonly objects: readonly R2ObjectLike[];
    readonly truncated: boolean;
    readonly cursor?: string;
  }>;
  /** Starts a multipart upload of `key`, for a stream of unknown length. */
  readonly createMultipartUpload: (
    key: string,
    options?: { readonly httpMetadata?: { readonly contentType?: string } },
  ) => Promise<R2MultipartUploadLike>;
}

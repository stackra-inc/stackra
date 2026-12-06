/**
 * Stackra file contract:
 * Purpose: `R2MultipartUploadLike`, one R2 multipart upload as @stackra/filesystem drives it through the binding: upload
 *          a numbered part, complete with the parts' etags, or abort.
 * Boundary: a type only, structurally a subset of the runtime's own `R2MultipartUpload`, so this package needs no
 *           Workers type package. Every part but the last must be the same size (R2's rule).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0413 (streamed writes).
 */
import type { R2ObjectLike } from "#worker/types/r2-object-like.type";

/** One multipart upload in progress. */
export interface R2MultipartUploadLike {
  /** Uploads part `partNumber` (from 1) and answers its etag. */
  readonly uploadPart: (
    partNumber: number,
    value: Uint8Array,
  ) => Promise<{ readonly partNumber: number; readonly etag: string }>;
  /** Stores the object from the uploaded parts, in order. */
  readonly complete: (
    parts: readonly { readonly partNumber: number; readonly etag: string }[],
  ) => Promise<R2ObjectLike>;
  /** Drops the upload and every part uploaded so far. */
  readonly abort: () => Promise<void>;
}

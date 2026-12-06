/**
 * Stackra file contract:
 * Purpose: `R2ObjectLike`, the metadata of one R2 object as @stackra/filesystem reads it: key, size, upload time and
 *          content type.
 * Boundary: a type only, structurally a subset of the runtime's own `R2Object`.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */

/** The metadata of one stored object. */
export interface R2ObjectLike {
  /** The object's key in the bucket. */
  readonly key: string;
  /** The size in bytes. */
  readonly size: number;
  /** When it was written. */
  readonly uploaded: Date;
  /** The media type it was written with. */
  readonly httpMetadata?: { readonly contentType?: string };
}

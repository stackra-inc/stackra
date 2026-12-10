/**
 * Stackra file contract:
 * Purpose: `R2Bucket`: the R2 bucket binding.
 * Boundary: types only. Each interface is a subset of the platform's; never add a member the Worker does not call.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 3).
 */
import type { R2Body } from "#src/interfaces/r2-body.interface";
import type { R2Head } from "#src/interfaces/r2-head.interface";

/** The R2 bucket binding. */
export interface R2Bucket {
  /** Resolves to the object's metadata, or null when the key is absent. */
  head: (key: string) => Promise<R2Head | null>;
  /** Resolves to the object with its body, or null when the key is absent. */
  get: (key: string) => Promise<R2Body | null>;
  /**
   * Stores a value under the key with optional custom metadata. With `onlyIf` (conditional headers such as
   * `If-None-Match: *`), R2 stores it only when the condition holds and resolves to null when it does not.
   */
  put: (
    key: string,
    value: Uint8Array | string,
    options?: { readonly customMetadata?: Record<string, string>; readonly onlyIf?: Headers },
  ) => Promise<unknown>;
}

/**
 * Stackra file contract:
 * Purpose: R2's conditional write as the cache uses it: `etagDoesNotMatch: "*"` writes only a key that does not exist,
 *          `etagMatches` only over that exact version (an expired artifact being replaced). The write that fails its
 *          condition answers `null`, which the handler turns into 409 (STA-3969).
 * Boundary: a type only.
 * Runtime: worker
 * Governing contract: ADR 0026 (amendment 2026-12-09: no overwrite).
 */

/** The `onlyIf` of an R2 put. */
export interface TurboCachePutCondition {
  /** `*`: the key must not exist. */
  readonly etagDoesNotMatch?: string;
  /** The key must still hold the object with this etag. */
  readonly etagMatches?: string;
}

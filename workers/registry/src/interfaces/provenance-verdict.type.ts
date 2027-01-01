/**
 * Stackra file contract:
 * Purpose: `ProvenanceVerdict`: the verdict of `checkProvenance`: the statement's predicate type when the bundle names
 *          the tarball and verifies against the pinned Sigstore trust root, or the reason it is refused.
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 9, amendment 2026-12-09).
 */

/** The verdict of `checkProvenance`. */
export type ProvenanceVerdict =
  | { readonly ok: true; readonly predicateType: string }
  | { readonly ok: false; readonly reason: string };

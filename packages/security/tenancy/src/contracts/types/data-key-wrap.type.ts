/**
 * Stackra file contract:
 * Purpose: `DataKeyWrap`, one more wrapping of a tenant data key the store already holds: the key's id, the label of
 *          the root key version that wrapped it (`r2`) and the wrapped form. The `secret` KeyProvider driver writes one
 *          when the root key rotates, so a key minted under an older root version opens under the current one without
 *          the older version (ADR 0188, amendment of 2026-12-08).
 * Boundary: a type only. Ciphertext and ids only: the wrapped form opens only with that root version, for that tenant
 *           and that key id (the AES-GCM additional data binds all three), so it is safe to store beside the tenant's
 *           rows. The plaintext key never appears here.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (decision 2 and its amendments of 2026-11-09 and 2026-12-08); ADR 0173.
 */

/** A tenant data key wrapped again, under a newer root key version. */
export interface DataKeyWrap {
  /** The id of the data key it wraps (`k1`), the one sealed data names. */
  readonly id: string;
  /** The label of the root key version that wrapped it (`r2`). */
  readonly wrappedBy: string;
  /** The wrapped form (`sk1.r2.<iv>.<ciphertext>`, base64url parts). */
  readonly wrapped: string;
}

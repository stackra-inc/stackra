/**
 * Stackra file contract:
 * Purpose: `ServiceAccountKeyInfo`, the metadata of one key a service account holds: its id, when it was issued and
 *          when it expires, so `runway principals` can revoke the keys a newer one replaced once the grace period has
 *          passed (STA-3977, F9 of the 9 December security audit).
 * Boundary: a type only. Metadata, never key material: the identity provider's key list answers no key.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); ADR 0173; STA-3586; STA-3977 (F9).
 */

/** One key of a service account, without its material. */
export interface ServiceAccountKeyInfo {
  /** The key's id, which may be printed. */
  readonly id: string;

  /** When the key was issued. */
  readonly createdAt: Date;

  /** When the key stops working on its own. */
  readonly expiresAt: Date;
}

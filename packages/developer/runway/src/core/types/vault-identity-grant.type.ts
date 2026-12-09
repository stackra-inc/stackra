/**
 * Stackra file contract:
 * Purpose: `VaultIdentityGrant`, one machine identity a product's vault project grants a role to (`vault.identities`
 *          in the root `runway.yaml`): the deploying box or job identity, by name, with a built-in role.
 * Boundary: type only; an identity's name is not a secret. Only built-in roles (the free plan has no custom roles).
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */

/** A machine identity and its role on the project. */
export interface VaultIdentityGrant {
  /** The machine identity's name in the vault organisation (`tanel-build-runway`). */
  readonly name: string;
  /**
   * A built-in role: `member` by default, since `runway data apply` writes logins into `/runtime/data` and the free
   * plan has no per-folder rights; `viewer` for a reader; `admin` only when asked.
   */
  readonly role: string;
}

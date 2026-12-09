/**
 * Stackra file contract:
 * Purpose: `VaultProject`, one project of the self-hosted vault as the `VaultProvisioner` port answers it: its id, its
 *          display name and its slug.
 * Boundary: type only; names and ids, never a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */

/** A vault project. */
export interface VaultProject {
  /** The vault's own id of the project. */
  readonly id: string;
  /** The display name (`billing`), what the runway's `vault.project` names. */
  readonly name: string;
  /** The slug (`figentra-billing`); the vault refuses a slug shorter than five characters. */
  readonly slug: string;
}

/**
 * Stackra file contract:
 * Purpose: `VaultLocation`, a folder of the self-hosted vault by names: the project's display name, the vault
 *          environment's slug and the folder path. Where a generated secret goes, where a shared one is copied from or
 *          to.
 * Boundary: type only; names only, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */

/** A vault folder by names. */
export interface VaultLocation {
  /** The project's display name (`os`); the driver finds it by slug, then by name. */
  readonly project: string;
  /** The vault environment's slug (`staging`, `prod`). */
  readonly environment: string;
  /** The absolute folder path (`/runtime/platform`). */
  readonly path: string;
}

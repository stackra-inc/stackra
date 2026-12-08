/**
 * Stackra file contract:
 * Purpose: `VaultTarget`, where a role's credentials go in the vault: project, environment and path.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 7.
 */
/** A vault location; names only. */
export interface VaultTarget {
  /** The vault project (`pay-prod`). */
  readonly project: string;
  /** The vault environment (`production`). */
  readonly environment: string;
  /** The path inside it (`/runtime/data/main-db/app`). */
  readonly path: string;
}

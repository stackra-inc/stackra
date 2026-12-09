/**
 * Stackra file contract:
 * Purpose: `VaultLayout`, everything one environment of a product needs in the self-hosted vault, resolved from the
 *          root `runway.yaml` (`vaultLayoutOf`, STA-3858): the project (display name and the slugs to try when it is
 *          created), the vault environment, the folders, the machine identities and their roles, the declared secrets,
 *          and the Secrets Store copies the Worker members bind.
 * Boundary: type only; names only, never a value. `provisionVault` acts on the project part, `ensureGeneratedSecrets`
 *           on the secrets and the store copies.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0542 (decision 8); STA-3858.
 */
import type { VaultIdentityGrant } from "#core/types/vault-identity-grant.type";
import type { VaultSecretSpec } from "#core/types/vault-secret-spec.type";
import type { VaultStoreCopy } from "#core/types/vault-store-copy.type";

/** One environment's vault layout. */
export interface VaultLayout {
  /** The runway environment (`staging`, `production`). */
  readonly environment: string;
  /** The project's display name (`billing`). */
  readonly project: string;
  /** The slugs a create tries, in order; the vault refuses a slug under five characters or one still held. */
  readonly slugs: readonly string[];
  /** The vault environment's slug (`staging`, `prod`). */
  readonly vaultEnvironment: string;
  /** Every folder the environment needs, parents before children, each once (`/runtime`, `/runtime/deploy`, …). */
  readonly folders: readonly string[];
  /** The machine identities the project grants a role to. */
  readonly identities: readonly VaultIdentityGrant[];
  /** The secrets the environment declares, in name order. */
  readonly secrets: readonly VaultSecretSpec[];
  /** The vault secrets copied into the Cloudflare Secrets Store, in member then name order. */
  readonly stores: readonly VaultStoreCopy[];
}

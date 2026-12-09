/**
 * Stackra file contract:
 * Purpose: `VaultPorts`, the drivers one vault run acts through: the vault provisioner and, when the job can reach
 *          Cloudflare, the Secrets Store.
 * Boundary: type only; the caller picks the drivers (`vaultPortsOf` from the job's environment, or memory drivers in a
 *           test).
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import type { SecretsStore } from "#core/ports/secrets-store.port";
import type { VaultProvisioner } from "#core/ports/vault-provisioner.port";

/** The drivers of one vault run. */
export interface VaultPorts {
  /** The vault the run provisions. */
  readonly provisioner: VaultProvisioner;
  /** The Cloudflare Secrets Store; absent when the job has no Cloudflare token, so store copies cannot run. */
  readonly store?: SecretsStore;
  /** The job's environment, where a store id is read by the variable's name. */
  readonly env: Readonly<Record<string, string | undefined>>;
}

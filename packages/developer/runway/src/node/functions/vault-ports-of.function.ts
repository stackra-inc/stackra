/**
 * Stackra file contract:
 * Purpose: `vaultPortsOf(env)`, the drivers one vault run acts through, from the job's environment (STA-3858): the
 *          `infisical` provisioner, and the `cloudflare-api` Secrets Store when the job carries a Cloudflare token.
 * Boundary: builds drivers only; nothing connects until a port is called, and every credential is read by name then.
 * Runtime: node
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0542 (decision 8); STA-3858.
 */
import type { VaultPorts } from "#core/types/vault-ports.type";
import { CloudflareSecretsStoreDriver } from "#node/drivers/cloudflare-secrets-store.driver";
import { InfisicalVaultProvisionerDriver } from "#node/drivers/infisical-vault-provisioner.driver";

/**
 * The drivers for a run with `env`.
 *
 * @example
 * const ports = vaultPortsOf(process.env);
 */
export function vaultPortsOf(
  env: Readonly<Record<string, string | undefined>> = process.env,
): VaultPorts {
  const provisioner = Object.assign(new InfisicalVaultProvisionerDriver(), { env });
  const store =
    (env["CLOUDFLARE_API_TOKEN"] ?? "") === ""
      ? undefined
      : Object.assign(new CloudflareSecretsStoreDriver(), { env });
  return { provisioner, env, ...(store === undefined ? {} : { store }) };
}

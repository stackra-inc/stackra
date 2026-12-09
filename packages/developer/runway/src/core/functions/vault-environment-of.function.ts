/**
 * Stackra file contract:
 * Purpose: `vaultEnvironmentOf(vault, environment)`, the vault environment one runway environment's secrets live in
 *          (STA-3858): `vault.environments.<env>`, else `VAULT_DEFAULTS.environments` (`production` → `prod`), else the
 *          environment's own name. `vaultLayoutOf` and `readDataDeclaration` both read it, so the data step writes its
 *          logins where `runway vault ensure` made the folders.
 * Boundary: pure; reads the root runway's `vault` section and nothing else of the root, so a caller holding only that
 *           section (`readDataDeclaration` without the parsed root) gets the same answer as the full layout.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import { VAULT_DEFAULTS } from "#core/constants/vault-defaults.constant";
import type { RootRunway } from "#core/types/root-runway.type";

/**
 * The vault environment of `environment` under the root runway's `vault` section.
 *
 * @param vault - the root runway's `vault` section (checked by `VAULT_SECTION_SCHEMA`).
 * @param environment - the runway environment (`production`).
 * @example
 * vaultEnvironmentOf({ project: "pay-prod" }, "production"); // "prod"
 */
export function vaultEnvironmentOf(
  vault: NonNullable<RootRunway["vault"]>,
  environment: string,
): string {
  return (
    vault.environments?.[environment as keyof typeof vault.environments] ??
    VAULT_DEFAULTS.environments[environment] ??
    environment
  );
}

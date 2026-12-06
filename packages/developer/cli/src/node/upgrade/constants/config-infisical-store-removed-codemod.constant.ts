/**
 * Stackra file contract:
 * Purpose: `CONFIG_INFISICAL_STORE_REMOVED_CODEMOD`, 0.19.0: `@stackra/config` no longer ships the Infisical secret
 *          store; the replacement is a deployment choice, so a person removes each import of its names.
 * Boundary: data only. A note with its manual step: the source codemod engines (ast-grep, ts-morph) are not shipped
 *           yet, so `stackra upgrade` prints this and a person makes the change.
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0525; STA-145; changeset cb26737.
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** Secrets from SOPS files, not Infisical. */
export const CONFIG_INFISICAL_STORE_REMOVED_CODEMOD: UpgradeCodemod = {
  id: "config-infisical-store-removed",
  version: "0.19.0",
  title: "The Infisical secret store is removed from @stackra/config",
  note: "InfisicalSecretStoreDriver, InfisicalConfig, InfisicalConfig$ and InfisicalOptions are removed, with the infisical candidate of the SecretStore port and the INFISICAL_CLIENT_ID and INFISICAL_CLIENT_SECRET env rows (ADR 0525). Remove each import of those names from @stackra/config and select the memory or aws_secrets_manager SecretStore driver; a deployed runtime reads the platform's store through envSecrets. stackra gen then drops the infisical candidate from the committed manifest.",
  source: "cb26737, ADR 0525",
};

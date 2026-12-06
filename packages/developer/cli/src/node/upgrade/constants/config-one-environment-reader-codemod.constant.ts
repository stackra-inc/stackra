/**
 * Stackra file contract:
 * Purpose: `CONFIG_ONE_ENVIRONMENT_READER_CODEMOD`, 0.34.0: one reader decides the environment a process runs as, and only the runtime sets it.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset one-environment-reader (5d0e7b5).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** The environment is runtime-only. */
export const CONFIG_ONE_ENVIRONMENT_READER_CODEMOD: UpgradeCodemod = {
  id: "config-one-environment-reader",
  version: "0.34.0",
  title: "STACKRA_ENVIRONMENT is runtime-only, read by one reader",
  note: "A configuration field mapped to STACKRA_ENVIRONMENT is runtime-only: a runway config value or a test's values for it fails boot with ConfigInvalidError, and a value outside dev, test, preview, staging and production (prod, a typo) fails boot. Remove any environment value from a runway config block or a test's values for such a configuration (outbox.relay_inbox, market_packs) and set the variable on the runtime instead, or leave it unset on a platform that reports its environment; a preview deployment boots as preview only when the platform reports it or STACKRA_ENVIRONMENT=preview is set. stackra gen writes each service's environment.ts.",
  source: "5d0e7b5, STA-2844",
};

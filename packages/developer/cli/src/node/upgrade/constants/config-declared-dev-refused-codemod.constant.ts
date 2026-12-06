/**
 * Stackra file contract:
 * Purpose: `CONFIG_DECLARED_DEV_REFUSED_CODEMOD`, 0.34.0: a declared `dev` or `test` on a platform that is no developer machine and no known
 *          deployment stops boot.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset config-refuse-declared-dev-on-unknown-platform (422f765).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** A self-hosted image that declares dev or test stops booting. */
export const CONFIG_DECLARED_DEV_REFUSED_CODEMOD: UpgradeCodemod = {
  id: "config-declared-dev-refused",
  version: "0.34.0",
  title: "A declared dev or test environment on an unknown platform stops boot",
  note: "readEnvironment refuses STACKRA_ENVIRONMENT=dev or test on a platform that is no developer machine and no known deployment, such as a self-hosted image without infra metadata, so a variable copied from a laptop no longer runs an image with memory stores, dev sign-in and an unbound audit trail. If an image stops booting, set STACKRA_ENVIRONMENT to preview, staging or production in its runtime; the refusal names the platform's own reported values. A developer machine, a local test run and a deployed platform read the variable as before.",
  source: "422f765",
};

/**
 * Stackra file contract:
 * Purpose: `APP_RUNWAY_CONFIG_AT_BOOT_CODEMOD`, 0.34.0: runway's `config` values reach boot through a generated `runway-config.ts`.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset runway-values-reach-boot (8ca387c).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** Runway config values reach boot. */
export const APP_RUNWAY_CONFIG_AT_BOOT_CODEMOD: UpgradeCodemod = {
  id: "app-runway-config-at-boot",
  version: "0.34.0",
  title: "Runway config values reach boot through a generated runway-config.ts",
  note: "stackra gen writes .stackra/gen/runway-config.ts for a service whose runway (or the root's defaults.service.config) sets a config value, and bootApp applies the running environment's values as the values layer (ADR 0296). Run stackra gen so each service gets it; a runway value that was ignored before now takes effect, so read each service's runway config blocks before you deploy, and a value for a runtime-only field (one mapped to STACKRA_ENVIRONMENT) fails boot.",
  source: "8ca387c, STA-2798",
};

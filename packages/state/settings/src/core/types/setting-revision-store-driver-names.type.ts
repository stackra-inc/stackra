/**
 * Stackra file contract:
 * Purpose: the `DriverRegistry` entry of `SettingRevisionStore`, so `DriverName<SettingRevisionStore>` is
 *          `"memory" | "postgres"` (the type of `settings.revisions`, STA-3883).
 * Boundary: a module augmentation only; the stand-in for the one gen writes into `#stackra/wiring` (STA-339).
 *           `SettingsConfigOptions` imports this file so the augmentation travels with the config shape.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16); ADR 0263 (gen writes the wiring).
 */
import type { SETTING_REVISION_STORE_DRIVERS } from "#core/constants/setting-revision-store-drivers.constant";

declare module "@stackra/container" {
  interface DriverRegistry {
    /** The driver names of `SettingRevisionStore` (`memory`, `postgres`). */
    "settings.SettingRevisionStore": (typeof SETTING_REVISION_STORE_DRIVERS)[number];
  }
}

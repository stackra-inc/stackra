/**
 * Stackra file contract:
 * Purpose: `SettingsConfigOptions`, the shape of `SettingsConfig`: which `SettingValueStore` driver holds the stored
 *          values, which `SettingRevisionStore` driver keeps the revisions (STA-3883) and which `SettingFloorSource`
 *          driver supplies the floors, and the running environment.
 * Boundary: a shape class; it registers this package's own schema (`SETTINGS_CONFIG_SCHEMA`) for itself when the
 *           module loads. Named `...ConfigOptions` because `SettingsOptions` is what `Settings({...})` takes. The
 *           defaults are `memory`, allowed only in `dev` and `test` for `store` and `revisions`: a deployed
 *           environment (`STACKRA_ENVIRONMENT` `preview`, `staging` or `production`, as the one reader
 *           `readEnvironment` of @stackra/config settles it) names `postgres` in runway, or boot fails (ADR 0541).
 *           `floors` is not refused: `registered_floor_guard` is node-only, so a Workers environment selects
 *           `market_pack`.
 * Runtime: isomorphic
 * Governing contract: ADR 0213; ADR 0146 as amended; ADR 0294 (decisions 19 and 26); ADR 0541 (decisions 1 and 5);
 *                     ADR 0296 (amendment 2026-11-26); STA-2844; STA-3886.
 */
import "#core/types/setting-floor-source-driver-names.type";
import "#core/types/setting-revision-store-driver-names.type";
import "#core/types/setting-value-store-driver-names.type";

import { StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { registerSchemas, Schema } from "@stackra/validation";

import type { SettingFloorSource } from "#contracts/ports/setting-floor-source.port";
import type { SettingRevisionStore } from "#contracts/ports/setting-revision-store.port";
import type { SettingValueStore } from "#contracts/ports/setting-value-store.port";
import { SETTINGS_CONFIG_SCHEMA } from "#core/constants/settings-config-schema.constant";

/**
 * The settings' drivers.
 *
 * @example
 * export class SettingsConfig extends BaseSettingsConfig {
 *   override store = "postgres" as const;
 *   override revisions = "postgres" as const;
 *   override floors = "registered_floor_guard" as const;
 * }
 */
export class SettingsConfigOptions extends Schema {
  /**
   * Which `SettingValueStore` driver holds the stored values: `memory` (in process, `dev` and `test` only; the
   * default) or `postgres` (`./node`). A deployed environment (`preview`, `staging`, `production`) fails boot until it
   * names `postgres`.
   */
  store: DriverName<SettingValueStore> = "memory";

  /**
   * Which `SettingRevisionStore` driver keeps the revisions (history, approvals, schedules): `memory` (in process,
   * `dev` and `test` only; the default) or `postgres` (`./node`, `settings.stored_setting_revisions`), which a
   * deployed environment selects beside `store: postgres` (it fails boot otherwise). Both load on the engine and on
   * Cloudflare Workers (the `postgres` driver through Hyperdrive), so gen and the container pick it by this field on
   * every target.
   */
  revisions: DriverName<SettingRevisionStore> = "memory";

  /**
   * Which `SettingFloorSource` driver supplies the floors: `memory` (the default), `market_pack` (the market pack's
   * floors) or `registered_floor_guard` (`./node`, the floors the services registered), which a service on the engine
   * selects in production. `registered_floor_guard` is node-only (it loads under no Workers runtime), so a Workers
   * environment selects `market_pack`. Not refused in a deployed environment: it keeps no data.
   */
  floors: DriverName<SettingFloorSource> = "memory";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep `store` or `revisions` in `memory`; a deployed
   * one (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until each names `postgres`.
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[SettingsConfigOptions, SETTINGS_CONFIG_SCHEMA]]);

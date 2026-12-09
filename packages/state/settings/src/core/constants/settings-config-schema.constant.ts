/**
 * Stackra file contract:
 * Purpose: `SETTINGS_CONFIG_SCHEMA`, the zod schema this package ships for `SettingsConfig` (exported as
 *          `SettingsConfig$`): which `SettingValueStore`, `SettingRevisionStore` and `SettingFloorSource` drivers run,
 *          and the running environment. A deployed environment (`isDeployedEnvironment` of @stackra/config:
 *          `preview`, `staging`, `production`) refuses a `memory` value store or revision store, so `buildConfig` (and
 *          with it boot) fails with `ConfigInvalidError` naming the field to set (`postgres`), as tenancy's stores do.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `SettingsConfigOptions`' initializers (tested). `environment` is the closed
 *           `StackraEnvironment` list and comes only from `STACKRA_ENVIRONMENT` in the runtime (the one reader,
 *           STA-2844): a runway value or a test value cannot set it. The refusal covers `store` and `revisions` only:
 *           `floors` keeps its `memory` default (it holds no stored data), and `registered_floor_guard` is node-only,
 *           so a Workers environment selects `market_pack`. The refusal is a refinement of the object, so `.shape`
 *           stays readable, and it has no override: a deployment that wants memory is not a deployment.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 5: no memory store outside dev and test); ADR 0294 (decision 26: a
 *                     package ships its own `X$`); ADR 0213; ADR 0296 (amendment 2026-11-26); STA-2844; STA-3886.
 */
import { isDeployedEnvironment, StackraEnvironment } from "@stackra/config";
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { SETTING_FLOOR_SOURCE_DRIVERS } from "#core/constants/setting-floor-source-drivers.constant";
import { SETTING_REVISION_STORE_DRIVERS } from "#core/constants/setting-revision-store-drivers.constant";
import { SETTING_VALUE_STORE_DRIVERS } from "#core/constants/setting-value-store-drivers.constant";

/** What each refused store keeps, for the refusal's message. */
const KEEPS = {
  store: "the stored setting values",
  revisions: "the setting revisions (history, approvals and schedules)",
} as const;

/** The store fields the refusal covers, in the order it names them. */
const STORES = Object.keys(KEEPS) as readonly (keyof typeof KEEPS)[];

/** The shipped `SettingsConfig$`. */
export const SETTINGS_CONFIG_SCHEMA = z
  .object({
    store: z.enum(SETTING_VALUE_STORE_DRIVERS).default("memory"),
    // The revision store's selector (STA-3883): without it a service's wiring had two drivers and nothing to pick one.
    revisions: z.enum(SETTING_REVISION_STORE_DRIVERS).default("memory"),
    floors: z.enum(SETTING_FLOOR_SOURCE_DRIVERS).default("memory"),
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: z.enum(Enum.values(StackraEnvironment)).default(StackraEnvironment.Dev),
  })
  .superRefine((value, context) => {
    if (!isDeployedEnvironment(value.environment)) return;
    for (const field of STORES)
      if (value[field] === "memory")
        context.addIssue({
          code: "custom",
          path: [field],
          message:
            `the memory store keeps ${KEEPS[field]} in one process and loses them on restart, so ` +
            `${value.environment} refuses it: select postgres (runway config.settings.${field})`,
        });
  });

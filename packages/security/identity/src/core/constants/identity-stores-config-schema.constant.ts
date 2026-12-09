/**
 * Stackra file contract:
 * Purpose: `IDENTITY_STORES_CONFIG_SCHEMA`, the zod schema this package ships for `IdentityStoresConfig` (exported as
 *          `IdentityStoresConfig$`): the driver of each identity store (`apiKeys`, `servicePrincipals`,
 *          `automationPrincipals`) and the running environment. A deployed environment (`isDeployedEnvironment` of
 *          @stackra/config: `preview`, `staging`, `production`) refuses a `memory` store, so `buildConfig` (and with it
 *          boot) fails with `ConfigInvalidError` naming the field.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `IdentityStoresOptions`' initializers (tested). `environment` is the closed
 *           `StackraEnvironment` list and comes only from `STACKRA_ENVIRONMENT` in the runtime (the one reader,
 *           STA-2844): a runway value or a test value cannot set it. `apiKeys: "service"` is a deployed driver (it
 *           reads the identity service), and `servicePrincipals` defaults to `config`, the configured callers
 *           (STA-3565), so only `memory` is refused. The refusal is a refinement of the object, so
 *           `.shape` stays readable. It has no override: a deployment that wants memory is not a deployment.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1, 5 and 7.4); ADR 0294 (decision 26); ADR 0266 (decision 2); ADR 0296
 *                     (amendment 2026-11-26); STA-2844; STA-2798 (the same refusal for the action stores).
 */
import { isDeployedEnvironment, StackraEnvironment } from "@stackra/config";
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { API_KEY_STORE_DRIVERS } from "#core/constants/api-key-store-drivers.constant";
import { IDENTITY_STORE_DRIVERS } from "#core/constants/identity-store-drivers.constant";
import { SERVICE_PRINCIPALS_DRIVERS } from "#core/constants/service-principals-drivers.constant";

/** What each store keeps, for the refusal's message. */
const KEEPS = {
  apiKeys: "the hashes of the issued API keys",
  servicePrincipals: "the service principals",
  automationPrincipals: "the automation principals",
} as const;

/** The fields the refusal checks, in the order its issues name them. */
const STORES = ["apiKeys", "servicePrincipals", "automationPrincipals"] as const;

/** The shipped `IdentityStoresConfig$`. */
export const IDENTITY_STORES_CONFIG_SCHEMA = z
  .object({
    apiKeys: z.enum(API_KEY_STORE_DRIVERS).default("memory"),
    // config: the callers runway renders (STA-3565), as gen bound before this field selected the driver
    servicePrincipals: z.enum(SERVICE_PRINCIPALS_DRIVERS).default("config"),
    automationPrincipals: z.enum(IDENTITY_STORE_DRIVERS).default("memory"),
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
            `${value.environment} refuses it: select postgres (runway config.identity.identity_stores.${field})`,
        });
  });

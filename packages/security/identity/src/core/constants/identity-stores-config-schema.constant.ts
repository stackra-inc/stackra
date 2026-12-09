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
import { refuseDevOnly, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { z } from "zod";

import { API_KEY_STORE_DRIVERS } from "#core/constants/api-key-store-drivers.constant";
import { IDENTITY_STORE_DRIVERS } from "#core/constants/identity-store-drivers.constant";
import { SERVICE_PRINCIPALS_DRIVERS } from "#core/constants/service-principals-drivers.constant";

/** The shipped `IdentityStoresConfig$`. */
export const IDENTITY_STORES_CONFIG_SCHEMA = z
  .object({
    apiKeys: z.enum(API_KEY_STORE_DRIVERS).default("memory"),
    // config: the callers runway renders (STA-3565), as gen bound before this field selected the driver
    servicePrincipals: z.enum(SERVICE_PRINCIPALS_DRIVERS).default("config"),
    automationPrincipals: z.enum(IDENTITY_STORE_DRIVERS).default("memory"),
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine(
    refuseDevOnly("identity.identity_stores", {
      apiKeys: {
        why: "keeps the hashes of the issued API keys in one process and loses them on restart",
        select: "postgres",
      },
      servicePrincipals: {
        why: "keeps the service principals in one process and loses them on restart",
        select: "postgres",
      },
      automationPrincipals: {
        why: "keeps the automation principals in one process and loses them on restart",
        select: "postgres",
      },
    }),
  );

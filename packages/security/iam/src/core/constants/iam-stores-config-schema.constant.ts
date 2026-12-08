/**
 * Stackra file contract:
 * Purpose: `IAM_STORES_CONFIG_SCHEMA`, the zod schema this package ships for `IamStoresConfig` (exported as
 *          `IamStoresConfig$`): the driver of each IAM store (`grants`) and the running environment. A deployed
 *          environment (`isDeployedEnvironment` of @stackra/config: `preview`, `staging`, `production`) refuses a
 *          `memory` store, so `buildConfig` (and with it boot) fails with `ConfigInvalidError` naming the field.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `IamStoresOptions`' initializers (tested). `environment` is the closed
 *           `StackraEnvironment` list and comes only from `STACKRA_ENVIRONMENT` in the runtime (the one reader,
 *           STA-2844): a runway value or a test value cannot set it. The refusal is a refinement of the object, so
 *           `.shape` stays readable. It has no override: a deployment that wants memory is not a deployment.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1, 5 and 7.3); ADR 0294 (decision 26); ADR 0266 (decision 2); ADR 0296
 *                     (amendment 2026-11-26); STA-2844; STA-2798 (the same refusal for the action stores).
 */
import { isDeployedEnvironment, StackraEnvironment } from "@stackra/config";
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { IAM_STORE_DRIVERS } from "#core/constants/iam-store-drivers.constant";

/** What each store keeps, for the refusal's message. */
const KEEPS = {
  grants: "the role grants",
} as const;

/** The stores the refusal checks, in field order. */
const STORES = ["grants"] as const;

/** The shipped `IamStoresConfig$`. */
export const IAM_STORES_CONFIG_SCHEMA = z
  .object({
    grants: z.enum(IAM_STORE_DRIVERS).default("memory"),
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
            `${value.environment} refuses it: select postgres (runway config.iam.iam_stores.${field})`,
        });
  });

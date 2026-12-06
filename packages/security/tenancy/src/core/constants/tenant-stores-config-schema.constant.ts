/**
 * Stackra file contract:
 * Purpose: `TENANT_STORES_CONFIG_SCHEMA`, the zod schema this package ships for `TenantStoresConfig` (exported as
 *          `TenantStoresConfig$`): the driver of each tenant store (`directory`, `members`, `profile`, `tokens`,
 *          `placement`, `shares`) and the running
 *          environment. A deployed environment (`isDeployedEnvironment` of @stackra/config: `preview`, `staging`,
 *          `production`) refuses a `memory` store, so `buildConfig` (and with it boot) fails with `ConfigInvalidError`
 *          naming the field.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `TenantStoresOptions`' initializers (tested). `environment` is the closed
 *           `StackraEnvironment` list and comes only from `STACKRA_ENVIRONMENT` in the runtime (the one reader,
 *           STA-2844): a runway value or a test value cannot set it. The refusal is a refinement of the object, so
 *           `.shape` stays readable. It has no override: a deployment that wants memory is not a deployment.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 5, second slice); ADR 0294 (decision 26); ADR 0266 (decision 2);
 *                     ADR 0296 (amendment 2026-11-26); STA-2844; STA-2798 (the same refusal for the action stores).
 */
import { isDeployedEnvironment, StackraEnvironment } from "@stackra/config";
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { TENANT_STORE_DRIVERS } from "#core/constants/tenant-store-drivers.constant";

/** What each store keeps, for the refusal's message. */
const KEEPS = {
  directory: "the tenants",
  members: "each tenant's members and invitations",
  profile: "each tenant's profile",
  tokens: "the tenant tokens of anonymous links and feeds",
  placement: "each tenant's region and cell",
  shares: "the cross-tenant shares",
} as const;

/** The store fields, in the order the refusal names them. */
const STORES = Object.keys(KEEPS) as readonly (keyof typeof KEEPS)[];

/** The shipped `TenantStoresConfig$`. */
export const TENANT_STORES_CONFIG_SCHEMA = z
  .object({
    directory: z.enum(TENANT_STORE_DRIVERS).default("memory"),
    members: z.enum(TENANT_STORE_DRIVERS).default("memory"),
    profile: z.enum(TENANT_STORE_DRIVERS).default("memory"),
    tokens: z.enum(TENANT_STORE_DRIVERS).default("memory"),
    placement: z.enum(TENANT_STORE_DRIVERS).default("memory"),
    shares: z.enum(TENANT_STORE_DRIVERS).default("memory"),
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
            `${value.environment} refuses it: select postgres (runway config.tenancy.tenant_stores.${field})`,
        });
  });

/**
 * Stackra file contract:
 * Purpose: `TENANT_STORES_CONFIG_SCHEMA`, the zod schema this package ships for `TenantStoresConfig` (exported as
 *          `TenantStoresConfig$`): the driver of each tenant store (`directory`, `members`, `profile`, `tokens`,
 *          `placement`, `shares`) and the running environment. A deployed environment (`isDeployedEnvironment` of
 *          @stackra/config: `preview`, `staging`, `production`) refuses a `memory` store, so `buildConfig` (and with
 *          it boot) fails with `ConfigInvalidError` naming the field.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `TenantStoresOptions`' initializers (tested). `environment` is the closed
 *           `StackraEnvironment` list and comes only from `STACKRA_ENVIRONMENT` in the runtime (the one reader,
 *           STA-2844): a runway value or a test value cannot set it. The refusal is a refinement of the object, so
 *           `.shape` stays readable. It has no override: a deployment that wants memory is not a deployment.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 5, second slice); ADR 0294 (decision 26); ADR 0266 (decision 2);
 *                     ADR 0296 (amendment 2026-11-26); STA-2844; STA-2798 (the same refusal for the action stores).
 */
import { refuseDevOnly, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { z } from "zod";

import { TENANT_STORE_DRIVERS } from "#core/constants/tenant-store-drivers.constant";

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
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine(
    refuseDevOnly("tenancy.tenant_stores", {
      directory: {
        why: "keeps the tenants in one process and loses them on restart",
        select: "postgres",
      },
      members: {
        why: "keeps each tenant's members and invitations in one process and loses them on restart",
        select: "postgres",
      },
      profile: {
        why: "keeps each tenant's profile in one process and loses them on restart",
        select: "postgres",
      },
      tokens: {
        why: "keeps the tenant tokens of anonymous links and feeds in one process and loses them on restart",
        select: "postgres",
      },
      placement: {
        why: "keeps each tenant's region and cell in one process and loses them on restart",
        select: "postgres",
      },
      shares: {
        why: "keeps the cross-tenant shares in one process and loses them on restart",
        select: "postgres",
      },
    }),
  );

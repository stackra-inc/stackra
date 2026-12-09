/**
 * Stackra file contract:
 * Purpose: `TENANT_KEYS_CONFIG_SCHEMA`, the zod schema this package ships for `TenantKeysConfig` (exported as
 *          `TenantKeysConfig$`): which `KeyProvider` and `TenantDataKeyStore` drivers run, the region's KMS key, the
 *          KMS region, the root key secret's name the `secret` driver reads, and the bounds of the unwrapped-key cache.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults; they equal `TenantKeysOptions`' initializers (tested). Ids, names and numbers only, never a
 *           key: `rootKeysSecret` is a secret name (SCREAMING_SNAKE), never its value.
 *           A deployed environment (`environment`, from `STACKRA_ENVIRONMENT` only, STA-2844) refuses `driver`
 *           `ephemeral` or `memory` and `store` `memory` through `refuseDevOnly` of @stackra/config, so boot fails with
 *           `ConfigInvalidError` naming the field (ADR 0541 amendment of 2026-12-09, STA-3944).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0188 (amendments of 2026-11-09 and
 *                     2026-12-08); ADR 0173.
 */
import { refuseDevOnly, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { z } from "zod";

import { TENANT_DATA_KEY_STORE_DRIVERS } from "#core/constants/tenant-data-key-store-drivers.constant";

/** The shipped `TenantKeysConfig$`. */
export const TENANT_KEYS_CONFIG_SCHEMA = z
  .object({
    // Any driver name: products ship their own `KeyProvider` drivers, and the container refuses a name no driver has
    // when it resolves the port (STA-2693).
    driver: z.string().min(1).default("ephemeral"),
    store: z.enum(TENANT_DATA_KEY_STORE_DRIVERS).default("memory"),
    kmsKeyId: z.string().default(""),
    region: z.string().default(""),
    cacheSeconds: z.int().min(1).max(86_400).default(300),
    cacheTenants: z.int().min(1).max(100_000).default(1000),
    rootKeysSecret: z
      .string()
      .regex(/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/u)
      .default("STACKRA_TENANT_ROOT_KEYS"),
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine(
    refuseDevOnly("tenancy.tenant_keys", {
      driver: {
        values: ["ephemeral", "memory"],
        why: "keeps the root key that wraps the tenant data keys in one process, so data sealed before a restart cannot be read after it",
        select: "secret or kms",
      },
      store: {
        why: "keeps the wrapped tenant data keys in one process, so data sealed before a restart cannot be read after it",
        select: "postgres",
      },
    }),
  );

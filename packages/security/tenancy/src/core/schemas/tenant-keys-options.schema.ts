/**
 * Stackra file contract:
 * Purpose: `TenantKeysOptions`, the shape of `TenantKeysConfig`: which `KeyProvider` driver serves the tenants' data
 *          keys and which `TenantDataKeyStore` holds them wrapped, the region's KMS key, the KMS region, the name of the
 *          root key secret the `secret` driver reads, and how long and for how many tenants unwrapped keys stay cached.
 * Boundary: a shape class; it registers this package's own schema (`TENANT_KEYS_CONFIG_SCHEMA`) for itself when the
 *           module loads. Ids, names and numbers only: the data keys stay wrapped in the store, and the root key's value
 *           is the secret store's, never configured here (ADR 0173). Each hosting region sets its own regional
 *           `kmsKeyId`, or its own root key secret, so an EU tenant's keys are wrapped only in the EU (ADR 0188
 *           amendment of 2026-11-09, point 5; amendment of 2026-12-08).
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendments of 2026-11-09 and 2026-12-08); ADR 0146 as amended; ADR 0294 (decisions 19
 *                     and 26).
 */
import "#core/types/tenant-data-key-store-driver-names.type";

import { StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import type { KeyProvider } from "@stackra/contracts";
import { Int, registerSchemas, Schema } from "@stackra/validation";

import type { TenantDataKeyStore } from "#contracts/ports/tenant-data-key-store.port";
import { TENANT_KEYS_CONFIG_SCHEMA } from "#core/constants/tenant-keys-config-schema.constant";

/**
 * The tenant key settings.
 * @example
 * export class TenantKeysConfig extends BaseTenantKeysConfig {
 *   override driver = "kms" as const;
 *   override store = "postgres" as const;
 *   override kmsKeyId = "alias/tenant-data-keys";
 * }
 */
export class TenantKeysOptions extends Schema {
  /** How long an unwrapped key stays cached, in seconds. */
  @Int({
    min: 1,
    max: 86_400,
  })
  cacheSeconds = 300;

  /** At most this many tenants' unwrapped keys are cached; the least recently used leaves first. */
  @Int({
    min: 1,
    max: 100_000,
  })
  cacheTenants = 1000;

  /**
   * Which `KeyProvider` driver runs: `ephemeral` (random keys in process, dev and tests), `kms` (AWS KMS on the
   * engine), `secret` (a root key from the secret store wraps them with Web Crypto: the one that runs on Cloudflare
   * Workers, ADR 0188 amendment of 2026-12-08), or one a product ships. This package declares no `DriverRegistry` entry for the port: the member's generated wiring declares
   * the names it has, and a narrower one here would clash with it (TS2717, STA-2693).
   */
  driver: DriverName<KeyProvider> = "ephemeral";

  /** Which `TenantDataKeyStore` holds the wrapped keys: `memory` (dev and tests) or `postgres` (production). */
  store: DriverName<TenantDataKeyStore> = "memory";

  /** The region's KMS key id, ARN or alias the `kms` driver wraps and unwraps with; it refuses while empty. */
  kmsKeyId = "";

  /** The KMS region the `aws-sdk` client calls (`eu-central-1`); empty means the SDK's default (`AWS_REGION`). */
  region = "";

  /**
   * The name of the secret the `secret` driver reads its root key versions from (`r2:<base64url>,r1:<base64url>`).
   * A name, never a value: on Cloudflare Workers the secret lives in the Secrets Store and reaches the bound
   * `SecretStore` at boot; on the engine it is a runtime secret like any other.
   */
  rootKeysSecret = "STACKRA_TENANT_ROOT_KEYS";

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep `driver` `ephemeral` (or `memory`) or `store`
   * `memory`; a deployed one (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until `driver`
   * names `secret` or `kms` and `store` names `postgres`, or sealed data would be unreadable after a restart (ADR 0541
   * decision 7.2 and its amendment of 2026-12-09).
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[TenantKeysOptions, TENANT_KEYS_CONFIG_SCHEMA]]);

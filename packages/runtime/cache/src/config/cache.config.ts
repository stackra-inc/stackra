/**
 * Stackra file contract:
 * Purpose: `CacheConfig`, the cache's configuration (key `cache`): the driver, the namespace, fill-lock and metrics
 *          drivers, the memory driver's entry bound, the lifetime jitter, the cross-instance fill wait, the Valkey
 *          server and key prefix, the Postgres tables' schema and sweep size, and the Workers KV binding.
 * Boundary: a configuration class over `CacheOptions` whose only env map entry is `environment` (below); runway's `config.cache` layer sets it per
 *           environment, and the `CACHE_VALKEY_URL` secret comes from the secret store. A host overrides it as
 *           `class CacheConfig extends BaseCacheConfig` with `override` members only.
 *           Its env map is `environment` to `STACKRA_ENVIRONMENT`, which makes the field runtime-only (STA-2844): a
 *           deployed environment refuses the dev-only default at boot (ADR 0541 amendment of 2026-12-09, STA-3944).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0150 (decisions 1 and 4).
 */
import { Config } from "@stackra/config";

import { CacheOptions } from "#core/schemas/cache-options.schema";

/**
 * The cache's configuration.
 *
 * @example
 * import { CacheConfig as BaseCacheConfig } from "@stackra/cache";
 *
 * export class CacheConfig extends BaseCacheConfig {
 *   override maxEntries = 50_000;
 * }
 */
export class CacheConfig extends Config({
  schema: CacheOptions,
  env: { environment: "STACKRA_ENVIRONMENT" },
}) {}

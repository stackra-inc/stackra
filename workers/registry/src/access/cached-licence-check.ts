/**
 * Stackra file contract:
 * Purpose: `cachedLicenceCheck`: the licence check behind the edge cache, and `forget`, which drops the cached
 *          answers of a licence's tokens when the licence API changes that licence (STA-3976 F4).
 * Boundary: caching only; the cache key is the token's SHA-256, never the token, the same hash `licence_tokens`
 *           stores, so the licence API can name the keys to drop without knowing a token. The cache is the registry's
 *           own named cache (main.ts), so no other Worker on the zone can read or fill it. `forget` reaches this data
 *           centre only; elsewhere an entry ends after REGISTRY_TOKEN_CACHE_SECONDS, the revocation bound.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3 and 13, as amended 2026-12-09).
 */
import type { LicenceCheck } from "#src/access/licence-check.port";
import { sha256Hex } from "#src/bytes/sha256-hex";
import type { EdgeCache } from "#src/interfaces/edge-cache.interface";
import type { LicenceView } from "#src/interfaces/licence-view.interface";

/** A synthetic origin: cache keys must be URLs, and this one is never fetched. */
const CACHE_ORIGIN = "https://licence-check.stackra-registry.internal";

/** The cache key of one token hash. */
const keyOf = (hash: string): Request => new Request(`${CACHE_ORIGIN}/${hash}`);

/**
 * The licence check behind the edge cache.
 *
 * @example
 * const licences = cachedLicenceCheck(new D1LicenceCheck(env.DB), caches.default, settings.tokenCacheSeconds);
 */
export function cachedLicenceCheck(
  inner: LicenceCheck,
  cache: EdgeCache,
  seconds: number,
): LicenceCheck {
  return {
    async check(token) {
      const key = keyOf(await sha256Hex(token));
      const hit = await cache.match(key);
      if (hit !== undefined) return (await hit.json()) as LicenceView;
      const licence = await inner.check(token);
      if (licence !== null)
        await cache.put(
          key,
          new Response(JSON.stringify(licence), {
            headers: { "content-type": "application/json", "cache-control": `max-age=${seconds}` },
          }),
        );
      return licence;
    },
    async forget(tokenHashes) {
      await Promise.all(tokenHashes.map((hash) => cache.delete(keyOf(hash))));
    },
  };
}

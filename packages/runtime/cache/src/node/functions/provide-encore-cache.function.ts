/**
 * Stackra file contract:
 * Purpose: `provideEncoreCache`, what the generated `stackra-encore/<member>/cache.ts` calls with the calls of the
 *          Encore cache cluster and keyspaces it declares, so the `encore` `Cache` driver runs on them without this
 *          package importing `encore.dev` (ADR 0124).
 * Boundary: replaces what an earlier call provided; refuses a call set missing one of its functions, so a hand-edited
 *           file fails at boot instead of on the first cache miss.
 * Runtime: node
 * Governing contract: ADR 0124 (Encore is generated); ADR 0150 (decisions 1, 2 and 4); STA-2935.
 */
import { ENCORE_CACHE } from "#node/constants/encore-cache.constant";
import type { EncoreCacheOperations } from "#node/types/encore-cache-operations.type";

/** Every call the driver needs, in the order the type lists them. */
const CALLS: readonly (keyof EncoreCacheOperations)[] = [
  "get",
  "set",
  "setIfNotExists",
  "delete",
  "setAdd",
  "setItems",
  "setRemove",
  "setDelete",
];

/**
 * Hands the Encore keyspace calls of a service to the `encore` cache driver.
 *
 * @param operations - closures over the entries `StringKeyspace` and the sets `StringSetKeyspace`.
 * @throws TypeError when a call is missing or not a function.
 * @example
 * // stackra-encore/commerce/cache.ts (generated)
 * provideEncoreCache({ get: (key) => entries.get(key), ... });
 */
export function provideEncoreCache(operations: EncoreCacheOperations): void {
  for (const call of CALLS)
    if (typeof operations[call] !== "function")
      throw new TypeError(`provideEncoreCache: \`${call}\` is not a function`);
  ENCORE_CACHE.operations = operations;
}

/**
 * Stackra file contract:
 * Purpose: `provideEncoreCache`, what the generated `stackra-encore/<member>/cache.ts` calls with its member key and
 *          the calls of the Encore cache cluster and keyspaces it declares, so the `encore` `Cache` driver of that
 *          member runs on them without this package importing `encore.dev` (ADR 0124).
 * Boundary: fills the member's own slot, replacing only what an earlier call for that member provided, so two members
 *           in one process keep their own keyspaces (STA-2949); refuses an empty member key and a call set missing
 *           one of its functions, so a hand-edited file fails at boot instead of on the first cache miss.
 * Runtime: node
 * Governing contract: ADR 0124 (Encore is generated); ADR 0150 (decisions 1, 2 and 4); STA-2935; STA-2949.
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
 * Hands the Encore keyspace calls of one member to its `encore` cache driver.
 *
 * @param member - the member key the generated file belongs to (`shop`).
 * @param operations - closures over the entries `StringKeyspace` and the sets `StringSetKeyspace`.
 * @throws TypeError when the member key is empty, or a call is missing or not a function.
 * @example
 * // stackra-encore/commerce/cache.ts (generated)
 * provideEncoreCache("commerce", { get: (key) => entries.get(key), ... });
 */
export function provideEncoreCache(member: string, operations: EncoreCacheOperations): void {
  if (typeof member !== "string" || member === "")
    throw new TypeError("provideEncoreCache: the member key is empty");
  for (const call of CALLS)
    if (typeof operations[call] !== "function")
      throw new TypeError(`provideEncoreCache: \`${call}\` is not a function`);
  ENCORE_CACHE.members.set(member, operations);
}

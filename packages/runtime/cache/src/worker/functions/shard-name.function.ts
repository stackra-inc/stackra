/**
 * Stackra file contract:
 * Purpose: `shardName(shard)`, the name of the `CacheObject` that holds shard `shard` (`shard-3`): what the driver passes
 *          to the namespace's `idFromName`.
 * Boundary: pure and internal to the `./worker` entry. The name is part of the stored state's identity (the object's id
 *           is derived from it), so it never changes once released.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150 (decision 2).
 */

/**
 * The object name of shard `shard`.
 *
 * @example
 * namespace.idFromName(shardName(3)); // the id of "shard-3"
 */
export function shardName(shard: number): string {
  return `shard-${shard}`;
}

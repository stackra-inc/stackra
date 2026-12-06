/**
 * Stackra file contract:
 * Purpose: `shardOf(key, shards)`, the shard a lock key lives in: a stable 32-bit FNV-1a hash of the key's UTF-8 bytes,
 *          modulo the shard count, so every isolate of every version of a Worker sends one key to one
 *          `LockObject`.
 * Boundary: pure and internal to the `./worker` entry. The answer depends only on the key and the count, never on the
 *           runtime or the process, so it must never change shape once released: a different hash would move held
 *           keys to other objects and let two holders in. Changing `locking.durableObject.shards` moves keys too, so
 *           the README tells operators to change it only with no lease in flight.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/** The FNV-1a 32-bit offset basis. */
const OFFSET_BASIS = 0x81_1c_9d_c5;

/** The FNV-1a 32-bit prime. */
const PRIME = 0x01_00_01_93;

/** Turns a key into the UTF-8 bytes the hash reads. */
const UTF8 = new TextEncoder();

/**
 * The shard, from `0` to `shards - 1`, that holds `key`.
 *
 * @throws RangeError when `shards` is not a whole number of at least one.
 * @example
 * const shard = shardOf("scheduler.cron:report", config.durableObject.shards);
 */
export function shardOf(key: string, shards: number): number {
  if (!Number.isInteger(shards) || shards < 1)
    throw new RangeError(`A shard count is a whole number of at least one, not ${shards}`);
  let hash = OFFSET_BASIS;
  for (const byte of UTF8.encode(key)) {
    hash ^= byte;
    // Math.imul keeps the multiplication in 32 bits, as FNV-1a defines it; `>>> 0` reads it unsigned.
    hash = Math.imul(hash, PRIME) >>> 0;
  }
  return hash % shards;
}

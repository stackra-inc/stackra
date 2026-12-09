/**
 * Stackra file contract:
 * Purpose: `MemoryRateLimitStoreDriver`, the in-process `RateLimitStore`: one token bucket per key, refilled lazily on
 *          each take from the time since the last one.
 * Boundary: one process only, so limits are per instance; a deployment with several instances binds a shared driver.
 *           `take` never awaits between the read and the write, so it is atomic. Time comes from the caller (the
 *           pipeline's frozen clock), so a test moves time by passing it. The map is bounded (STA-3979 F11): a bucket
 *           that has refilled to capacity is the same as no bucket, so every `SWEEP_EVERY` takes the sweep drops each
 *           bucket whose refill time has passed, and a hard cap of `MAX_BUCKETS` live buckets drops the least recently
 *           used one when a flood of distinct keys (one per spoofed address) would otherwise grow the map without end.
 *           Dropping a bucket that is not yet full gives that key a fresh, full bucket: the cap trades a little
 *           strictness for a bounded memory footprint, and is reached only by a key flood, never by real traffic.
 * Runtime: isomorphic
 * Governing contract: ADR 0217 (decision 2: token buckets); STA-3979 (F11 of the 2026-12-09 security audit).
 */
import { Driver } from "@stackra/container";

import { RateLimitStore } from "#contracts/ports/rate-limit-store.port";
import type { RateLimitBucket } from "#contracts/types/rate-limit-bucket.type";
import type { RateLimitDecision } from "#contracts/types/rate-limit-decision.type";
import { MEMORY_RATE_LIMIT_MAX_BUCKETS } from "#core/constants/memory-rate-limit-max-buckets.constant";
import { MEMORY_RATE_LIMIT_SWEEP_EVERY } from "#core/constants/memory-rate-limit-sweep-every.constant";

/**
 * A bucket's tokens at the time of its last take (epoch milliseconds), and the moment it is full again: after
 * `fullAt` the bucket is indistinguishable from a new one, so it may be forgotten. `Infinity` for a bucket that never
 * refills (a rate of zero).
 */
type State = { tokens: number; at: number; fullAt: number };

/** When a bucket holding `tokens` at `time` is full again; `Infinity` when it never refills. */
const fullAtOf = (tokens: number, time: number, bucket: RateLimitBucket): number =>
  tokens >= bucket.capacity
    ? time
    : bucket.tokensPerSecond > 0
      ? time + ((bucket.capacity - tokens) / bucket.tokensPerSecond) * 1000
      : Infinity;

/**
 * Token buckets in memory.
 *
 * @example
 * const store = new MemoryRateLimitStoreDriver();
 * await store.take("area:public:usr_1", { capacity: 20, tokensPerSecond: 1 }, new Date()); // { allowed: true, ... }
 */
export class MemoryRateLimitStoreDriver extends Driver(RateLimitStore) {
  /** Key to its bucket's state, least recently used first (a take re-inserts its key at the end). */
  private readonly buckets = new Map<string, State>();

  /** Takes since the last sweep. */
  private takes = 0;

  /** How many buckets are held now (a bucket expires at its sweep, not the moment it is full). */
  get size(): number {
    return this.buckets.size;
  }

  /** Refills the bucket to `now`, then takes one token when a whole one is there. */
  async take(key: string, bucket: RateLimitBucket, now: Date): Promise<RateLimitDecision> {
    const time = now.getTime();
    const state = this.buckets.get(key) ?? { tokens: bucket.capacity, at: time, fullAt: time };
    const elapsed = Math.max(0, time - state.at) / 1000;
    const tokens = Math.min(bucket.capacity, state.tokens + elapsed * bucket.tokensPerSecond);
    this.takes += 1;
    if (this.takes >= MEMORY_RATE_LIMIT_SWEEP_EVERY) this.sweep(time);
    if (tokens >= 1) {
      this.keep(key, { tokens: tokens - 1, at: time, fullAt: fullAtOf(tokens - 1, time, bucket) });
      return { allowed: true, remaining: Math.floor(tokens - 1), retryAfterMs: 0 };
    }
    this.keep(key, { tokens, at: time, fullAt: fullAtOf(tokens, time, bucket) });
    const retryAfterMs =
      bucket.tokensPerSecond > 0
        ? Math.ceil(((1 - tokens) / bucket.tokensPerSecond) * 1000)
        : Infinity;
    return { allowed: false, remaining: 0, retryAfterMs };
  }

  /** Drops every bucket that has refilled to capacity by `time`: it equals a new bucket, so nothing is lost. */
  private sweep(time: number): void {
    this.takes = 0;
    for (const [key, state] of this.buckets) if (state.fullAt <= time) this.buckets.delete(key);
  }

  /** Stores `state` as the most recently used bucket and drops the least recently used beyond the cap. */
  private keep(key: string, state: State): void {
    this.buckets.delete(key);
    this.buckets.set(key, state);
    while (this.buckets.size > MEMORY_RATE_LIMIT_MAX_BUCKETS) {
      const oldest = this.buckets.keys().next();
      if (oldest.done === true) break;
      this.buckets.delete(oldest.value);
    }
  }
}

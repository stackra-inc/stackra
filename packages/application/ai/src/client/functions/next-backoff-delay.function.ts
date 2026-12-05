/**
 * Stackra file contract:
 * Purpose: `nextBackoffDelay(attempt, random?)`, how long a dropped transport waits before reconnect attempt
 *          `attempt` (0 for the first): half a second doubled per attempt, capped at 30 seconds, plus up to a quarter
 *          of jitter.
 * Boundary: pure apart from `random`, which defaults to `Math.random` and is injectable so tests pin the jitter. The
 *           result never exceeds the cap plus its jitter, however many attempts were made.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 13: backoff; the only helper the kit socket may share).
 */
import { TRANSPORT_TIMING } from "#client/constants/transport-timing.constant";

/**
 * The delay before reconnect attempt `attempt`, in milliseconds.
 *
 * @example
 * nextBackoffDelay(0, () => 0); // 500
 * nextBackoffDelay(20, () => 1); // 37500: the 30-second cap plus a quarter
 */
export function nextBackoffDelay(attempt: number, random: () => number = Math.random): number {
  const { backoffBase, backoffCap, backoffJitter } = TRANSPORT_TIMING;
  const base = Math.min(backoffCap, backoffBase * 2 ** Math.min(Math.max(0, attempt), 30));
  return Math.round(base + random() * base * backoffJitter);
}

/**
 * Stackra file contract:
 * Purpose: `successCountKeysOf(counts)`, the counts a finished step shows, in one fixed order (created, updated,
 *          skipped, failed): only the ones the step gave, and a zero only for created, which says "nothing new".
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08: the counts are the ones the action has).
 */
import type { SuccessCounts } from "#contracts/types/success-counts.type";

/** The order the counts are shown in. */
const ORDER = ["created", "updated", "skipped", "failed"] as const;

/**
 * The keys of the counts to show.
 *
 * @param counts - what the step counted, if anything.
 * @returns the keys to draw, in order.
 * @example
 * successCountKeysOf({ created: 0, updated: 4, skipped: 0 }); // ["created", "updated"]
 */
export function successCountKeysOf(counts: SuccessCounts | undefined): (keyof SuccessCounts)[] {
  if (counts === undefined) return [];
  return ORDER.filter((key) => {
    const value = counts[key];
    return value !== undefined && (key === "created" || value > 0);
  });
}

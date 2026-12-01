/**
 * Stackra file contract:
 * Purpose: `TierVerdict`, the lowest tier a diff allows and the paths that set it.
 * Boundary: type only; `computedTier` builds it.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (tier floors); STA-2941.
 */

/** A computed tier with its reasons. */
export type TierVerdict = {
  /** One of `SPEC_TIERS`. */
  readonly tier: string;

  /** One `<why>: <paths>` line per floor at that tier. */
  readonly reasons: string[];
};

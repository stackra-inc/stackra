/**
 * Stackra file contract:
 * Purpose: `TierFloor`, one rule that raises a diff's lowest allowed tier when a changed path matches it.
 * Boundary: type only; `TIER_FLOORS` holds the rules.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (tier floors); STA-2941.
 */

/** A floor rule. */
export type TierFloor = {
  /** The tier the rule raises the floor to. */
  readonly tier: string;

  /** Why, as the gate's message says it (`a new service or package`). */
  readonly why: string;

  /** Whether a `git diff --name-status` row (its status letter and path) hits the rule. */
  readonly match: (status: string, path: string) => boolean;
};

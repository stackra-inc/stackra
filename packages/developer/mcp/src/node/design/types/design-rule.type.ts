/**
 * Stackra file contract:
 * Purpose: `DesignRule`, one numbered hard rule of the `stackra-ui` skill: the line as written, its imperative part
 *          (before the first `: `) and its reason (after it).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** A hard rule. */
export type DesignRule = {
  /** The rule's number in the rules list, starting at 1. */
  readonly number: number;
  /** The rule as written, without its number. */
  readonly text: string;
  /** The imperative part, before the first ": ". */
  readonly rule: string;
  /** The reason, after the first ": "; empty when the line has none. */
  readonly reason: string;
};

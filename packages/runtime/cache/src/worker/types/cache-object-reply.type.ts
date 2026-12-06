/**
 * Stackra file contract:
 * Purpose: `CacheObjectReply`, what a `CacheObject` answers to a well-formed request: the stored text of a `get`
 *          (`null` when nothing lives there), whether an `add` stored, the keys of a `keys`, the members of a
 *          `tagged`; a write answers `{}`.
 * Boundary: a type only, plain JSON. Internal to the `./worker` entry. A malformed request gets a 400 with an `error`
 *           text instead, which the driver turns into a thrown `Error`.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0150.
 */

/** The answer to one request; each request fills only its own field. */
export interface CacheObjectReply {
  /** `get`: the stored text, or `null` when nothing lives under the key. */
  readonly text?: string | null;

  /** `add`: whether the text was stored. */
  readonly added?: boolean;

  /** `keys`: the live keys under the prefix, in key order. */
  readonly keys?: readonly string[];

  /** `tagged`: the live members of the set, in key order. */
  readonly members?: readonly string[];
}

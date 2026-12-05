/**
 * Stackra file contract:
 * Purpose: `SeqVerdict`, what a sequence gate says about one server message: apply it, drop it as a replay
 *          duplicate, or heal a gap by resuming after the last applied `seq`.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 12).
 */

/** A sequence gate's verdict. */
export type SeqVerdict = "apply" | "duplicate" | "gap";

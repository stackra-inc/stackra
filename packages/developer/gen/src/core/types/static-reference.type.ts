/**
 * Stackra file contract:
 * Purpose: `StaticReference`, one reference `staticLiteral` read as its source text (`Target.Ios`, `shopDb`), and
 *          where it sits in the literal, so a caller that needs a literal (an adopted Encore name) can tell it from a
 *          quoted string of the same text.
 * Boundary: a type only; part of what `staticLiteral` and `defineCall` return.
 * Runtime: isomorphic
 * Governing contract: ADR 0295 (decision 1); STA-2933.
 */

/** A reference read as its source text, and where it sits. */
export interface StaticReference {
  /** The keys and indexes from the literal's root to the reference. */
  readonly path: readonly (string | number)[];
  /** The reference's source text, such as `Target.Ios`. */
  readonly source: string;
}

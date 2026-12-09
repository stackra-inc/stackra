/**
 * Stackra file contract:
 * Purpose: `RetiredTerm`, one entry of the retired-terms register (STA-3945): what the term is called, the pattern
 *          that finds it and the sentence a ruling note on an Accepted ADR says about it.
 * Boundary: type only; `readRetiredTerms` builds them from `apps/docs/adr/retired-terms.yaml`.
 * Runtime: node
 * Governing contract: ADR 0547; STA-3945.
 */

/** A retired term. */
export type RetiredTerm = {
  /** A short key, as `encore-cloud`. */
  readonly id: string;

  /** What a reader calls it, as `Encore Cloud`. */
  readonly label: string;

  /** Finds the term in a page. */
  readonly pattern: RegExp;

  /** The sentence a ruling note says about the term. */
  readonly ruling: string;
};

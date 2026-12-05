/**
 * Stackra file contract:
 * Purpose: `WordErrorScore`, a transcript's word errors against its reference: substitutions, deletions and
 *          insertions, the reference's word count, and the rate (their sum over the words).
 * Boundary: a type only; `wordErrorRate` builds it after `foldTranscript`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5); ADR 0305 (rules 10 and 12); STA-3330.
 */

/** Word errors against a reference. */
export interface WordErrorScore {
  /** (substitutions + deletions + insertions) / words; 0 for an empty reference heard as empty. */
  readonly rate: number;
  /** Reference words heard as other words. */
  readonly substitutions: number;
  /** Reference words not heard. */
  readonly deletions: number;
  /** Words heard that the reference does not have. */
  readonly insertions: number;
  /** The reference's word count. */
  readonly words: number;
}

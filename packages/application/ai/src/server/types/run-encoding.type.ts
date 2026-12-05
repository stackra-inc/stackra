/**
 * Stackra file contract:
 * Purpose: `RunEncoding`, what `encodeRun` did for one run: how many chunks it published and how many the wire schema
 *          refused.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 28).
 */
/** What encoding one run did. */
export interface RunEncoding {
  /** How many chunks were published. */
  readonly published: number;

  /** How many chunks the wire schema refused (never sent). */
  readonly dropped: number;
}

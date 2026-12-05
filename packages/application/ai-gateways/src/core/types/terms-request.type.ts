/**
 * Stackra file contract:
 * Purpose: `TermsRequest`, what one model call needs of a provider's terms: the data class it carries, the region it
 *          must stay in, whether zero retention is required, and whether the person is (or is treated as) a minor.
 * Boundary: a type only, filled by the caller from its own facts (the data class rule, the scope's region, the minors
 *           mode of the configuration), never from the model.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29); ADR 0360 (decision 15).
 */

/** What a call needs of a provider. */
export interface TermsRequest {
  /** The data class the call carries (`general` for unclassified data); absent means unknown, and is refused. */
  readonly dataClass: string | undefined;

  /** The region the data must stay in (`eu`). */
  readonly region: string;

  /** Whether only a zero-retention provider may take the call. */
  readonly zeroRetention: boolean;

  /** Whether the person is a minor, or of unknown age treated as one. */
  readonly minor: boolean;
}

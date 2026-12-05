/**
 * Stackra file contract:
 * Purpose: `TermsFacts`, the facts of a call a provider's terms are checked against, as the server resolves them: the
 *          data class, whether zero retention is required, and whether the person is (or is treated as) a minor.
 * Boundary: a type only. Resolved on the server from the session's actor, its scope and the configuration's minors
 *           mode (`termsFactsOf`), never taken from a client; a call may only make them stricter.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 27 and 29).
 */

/** A call's terms facts. */
export interface TermsFacts {
  /** The data class the call carries; absent means unknown, which every provider refuses. */
  readonly dataClass: string | undefined;
  /** Whether only a zero-retention provider may take the call. */
  readonly zeroRetention: boolean;
  /** Whether the person is a minor, or of unknown age treated as one. */
  readonly minor: boolean;
}

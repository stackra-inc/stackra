/**
 * Stackra file contract:
 * Purpose: `SpeechFacts`, what the server knows about a speech session that every provider must fit: whether the
 *          person is handled as a minor, the data residency region the audio must stay in, and whether only a provider
 *          that keeps nothing may take it.
 * Boundary: a branded type: the brand is a unique symbol this file never exports, so no code can write a `SpeechFacts`
 *           literal; only `speechFactsOf`, inside `SpeechService`, makes one from the `SpeechPolicySource` port.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0376 (decisions 1 and 7); ADR 0305 (rules 10 and 12).
 */

/** The brand only `speechFactsOf` writes. */
declare const SPEECH_FACTS: unique symbol;

/** The server's facts about one speech session. */
export interface SpeechFacts {
  /** The brand that only this package can write, so no other code can build one by hand. */
  readonly [SPEECH_FACTS]: true;
  /** True when the person is handled as a minor: no cloud speech at all. */
  readonly minor: boolean;
  /** The data residency region the audio must stay in (`eu`), or `undefined` when none is set. */
  readonly region: string | undefined;
  /** True when only a provider that keeps no audio or text may take the session. */
  readonly zeroRetention: boolean;
}

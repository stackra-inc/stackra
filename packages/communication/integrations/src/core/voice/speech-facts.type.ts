/**
 * Stackra file contract:
 * Purpose: `SpeechFacts`, what the server knows about a speech session that every provider must fit: whether the
 *          person is handled as a minor (a known minor, everyone in strict mode, or an unknown age the configuration
 *          treats as a minor), the data region the audio must stay in, and whether only a provider that keeps nothing
 *          may take it.
 * Boundary: a type only. The server builds it with `speechFactsOf` from verified identity and the minors mode; a
 *           caller or a client never supplies it. `SpeechService` enforces it before any provider is resolved.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0376 (decisions 1 and 7); ADR 0305 (rules 10 and 12).
 */

/** The server's facts about one speech session. */
export interface SpeechFacts {
  /** True when the person is handled as a minor: no cloud speech at all. */
  readonly minor: boolean;
  /** The data region the audio must stay in (`eu`), or `undefined` when none is set. */
  readonly region: string | undefined;
  /** True when only a provider that keeps no audio or text may take the session. */
  readonly zeroRetention: boolean;
}

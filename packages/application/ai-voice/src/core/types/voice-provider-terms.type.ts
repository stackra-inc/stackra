/**
 * Stackra file contract:
 * Purpose: `VoiceProviderTerms`, a speech provider's terms as the kit records them: the data regions a connection can
 *          serve and whether it keeps nothing of the audio or text.
 * Boundary: a type only; the values are data (`VOICE_PROVIDER_TERMS`) the product checks against its own contract with
 *           the provider and edits. Minors are not a term here: a minor never reaches a cloud provider.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0305 (rules 10 and 12); STA-3329.
 */

/** One speech provider's terms. */
export interface VoiceProviderTerms {
  /** The data regions the provider's connections serve from (`eu`, `us`), or `global` where none is promised. */
  readonly regions: readonly string[];
  /** Whether the provider keeps no audio or text in the mode the kit calls it in. */
  readonly zeroRetention: boolean;
}

/**
 * Stackra file contract:
 * Purpose: `VoiceTermsFacts`, what the server knows about a speech call that the provider's terms must fit: whether the
 *          person is a minor (or of unknown age treated as one), whether only a zero-retention provider may take it,
 *          and the data region it must stay in.
 * Boundary: a type only, the same facts `@stackra/ai-gateways`' `TermsFacts` carries for model calls plus the region.
 *           The server resolves them for each session (the person from identity, the scope's retention rule, the
 *           residency region) and binds them through `withVoiceTerms`; a caller never passes them.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26, 27 and 29); ADR 0305 (rules 10 and 12); STA-3329.
 */

/** The server's facts about one speech call. */
export interface VoiceTermsFacts {
  /** Whether the person is a minor, or of unknown age treated as one; a minor never reaches a cloud provider. */
  readonly minor: boolean;
  /** Whether only a provider that keeps nothing may take the call. */
  readonly zeroRetention: boolean;
  /** The data region the audio must stay in (`eu`), or `undefined` when none is set. */
  readonly region: string | undefined;
}

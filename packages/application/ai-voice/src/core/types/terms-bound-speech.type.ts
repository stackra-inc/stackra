/**
 * Stackra file contract:
 * Purpose: `TermsBoundSpeech`, a kit speech connection as `withVoiceTerms` needs it: the `Speech` port plus its
 *          provider's recorded terms and the region the connection serves from.
 * Boundary: a type only; `ElevenLabsSpeechConnection` and `WorkersAiSpeechConnection` fit it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); ADR 0305 (rules 10 and 12); STA-3329.
 */
import type { Speech } from "@stackra/integrations/contracts";

import type { VoiceProviderTerms } from "#core/types/voice-provider-terms.type";

/** A speech connection that knows its terms and region. */
export type TermsBoundSpeech = Speech & {
  /** The provider's recorded terms. */
  readonly voiceTerms: () => VoiceProviderTerms;
  /** The region this connection serves from (`eu`), or `global`. */
  readonly servedRegion: () => string;
};

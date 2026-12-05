/**
 * Stackra file contract:
 * Purpose: `withVoiceTerms(speech, facts)`, a speech connection that checks every call against the server's facts
 *          first (`checkVoiceTerms`) and refuses before any request when they do not fit: a minor, a call needing zero
 *          retention from a provider without it, a region the connection does not serve.
 * Boundary: the facts come from the server's own resolver, read at each call, never from the request or the client.
 *           A refusal throws `voice_terms_refused: <code>` before the provider sees a byte; nothing else changes, and
 *           `retainsAudio` stays the connection's (false for every kit driver). Metering stays `SpeechService`'s.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26, 27 and 29); STA-3329.
 */
import type { Speech, SpeechRequest } from "@stackra/integrations/contracts";

import { checkVoiceTerms } from "#core/functions/check-voice-terms.function";
import type { TermsBoundSpeech } from "#core/types/terms-bound-speech.type";
import type { VoiceTermsFacts } from "#core/types/voice-terms-facts.type";

/**
 * `speech` bound to the server's facts.
 *
 * @param speech - a kit speech connection.
 * @param facts - the server's resolver of this session's facts.
 * @returns a `Speech` that refuses a call the facts do not allow.
 * @example
 * const speech = withVoiceTerms(connection, () => voiceFactsOf(session));
 */
export function withVoiceTerms(speech: TermsBoundSpeech, facts: () => VoiceTermsFacts): Speech {
  const allow = () => {
    const verdict = checkVoiceTerms(speech.voiceTerms(), speech.servedRegion(), facts());
    if (!verdict.ok) throw new Error(`voice_terms_refused: ${verdict.code}`);
  };
  return {
    retainsAudio: speech.retainsAudio,
    listen: (audio: AsyncIterable<Uint8Array>, request: SpeechRequest) =>
      (async function* () {
        allow();
        yield* speech.listen(audio, request);
      })(),
    speak: (text: string, request: SpeechRequest) =>
      (async function* () {
        allow();
        yield* speech.speak(text, request);
      })(),
  };
}

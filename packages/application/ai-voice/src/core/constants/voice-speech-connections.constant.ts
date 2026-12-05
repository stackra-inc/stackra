/**
 * Stackra file contract:
 * Purpose: `VOICE_SPEECH_CONNECTIONS`, every `Speech` connection class the kit ships, for the region map's speech
 *          providers and for the check that each keeps no audio (ADR 0538 Enforcement).
 * Boundary: a constant; a new kit speech driver is added here, and the test then holds it to `retainsAudio: false`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 26 and its Enforcement line); STA-3329.
 */
import { ElevenLabsSpeechConnection } from "#core/connections/eleven-labs-speech.connection";
import { WorkersAiSpeechConnection } from "#core/connections/workers-ai-speech.connection";

/** The kit's speech connections. */
export const VOICE_SPEECH_CONNECTIONS = Object.freeze([
  ElevenLabsSpeechConnection,
  WorkersAiSpeechConnection,
] as const);

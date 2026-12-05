/**
 * Stackra file contract:
 * Purpose: `SpeechSession`, what `SpeechService` needs besides the audio for one stream: the caller's speech
 *          Connection classes by provider code, whom the stream's seconds are billed to, the server's facts about the
 *          person (minor, region, retention), and whether only a provider that keeps nothing may serve it.
 * Boundary: a type only. `facts` is required and built on the server (`speechFactsOf`) from verified identity and the
 *           minors mode, so no session reaches a provider without them; a minor's session is refused before any
 *           provider is resolved (ADR 0538 decision 27). `zeroRetention` is the caller's decision from the data class
 *           of what is said (health, privileged); either it or `facts.zeroRetention` asks for a provider that keeps
 *           nothing.
 * Runtime: isomorphic
 * Governing contract: ADR 0376 (decision 7: in-region and without retention for the health and privileged classes);
 *                     R3-SO-11; ADR 0538 (decisions 26 and 27).
 */
import type { Speech } from "#contracts/voice/speech.type";
import type { ProviderDrivers } from "#core/types/provider-drivers.type";
import type { SpeechFacts } from "#core/voice/speech-facts.type";
import type { VoiceUsage } from "#core/voice/voice-usage.type";

/** One stream's provider choice and billing. */
export interface SpeechSession {
  /** The caller's speech Connection class per provider code. */
  readonly drivers: ProviderDrivers<Speech>;

  /** Whom the seconds are billed to. */
  readonly usage: VoiceUsage;

  /** The server's facts about the person: a minor is refused, a region and zero retention narrow the providers. */
  readonly facts: SpeechFacts;

  /** Serve only from a provider whose `retainsAudio` is false. */
  readonly zeroRetention?: boolean;
}

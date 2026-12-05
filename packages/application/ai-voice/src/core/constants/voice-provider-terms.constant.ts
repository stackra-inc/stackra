/**
 * Stackra file contract:
 * Purpose: `VOICE_PROVIDER_TERMS`, the kit's default record of each cloud speech provider's terms: ElevenLabs serves
 *          from the EU (its EU residency host) and the US, and keeps nothing in its zero-retention mode, which the kit
 *          always asks for; Workers AI promises no region and is not recorded as zero retention.
 * Boundary: data, not code: these are the kit's reading of the providers' published terms, not checked against any
 *           contract here. A product confirms them with its own agreements (ElevenLabs' zero retention needs an
 *           eligible plan) and edits them; `withVoiceTerms` reads them.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5: ElevenLabs, EU, zero retention for adults; decisions 26 and 27); the
 *                     owner's rule "configuration, not code"; STA-3329.
 */
import type { VoiceProviderTerms } from "#core/types/voice-provider-terms.type";

/** Each provider's terms, by its integration's provider key. */
export const VOICE_PROVIDER_TERMS: Readonly<
  Record<"elevenlabs" | "workers_ai", VoiceProviderTerms>
> = Object.freeze({
  elevenlabs: { regions: ["eu", "us"], zeroRetention: true },
  workers_ai: { regions: ["global"], zeroRetention: false },
});

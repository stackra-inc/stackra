/**
 * Stackra file contract:
 * Purpose: `checkVoiceTerms(terms, served, facts)`, whether a speech call may go to a provider: never for a minor;
 *          only to a zero-retention provider when the call needs one; and only to a connection that serves the call's
 *          region.
 * Boundary: pure; the facts are the server's, the terms the product's record. The minor check comes first and has no
 *           exception: there is never a cloud fallback for a minor (ADR 0538 decision 27).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27); STA-3329.
 */
import type { VoiceProviderTerms } from "#core/types/voice-provider-terms.type";
import type { VoiceTermsFacts } from "#core/types/voice-terms-facts.type";

/**
 * The verdict on one call.
 *
 * @param terms - the provider's recorded terms.
 * @param served - the region this connection serves from (`eu`), or `global`.
 * @param facts - the server's facts about the call.
 * @returns `{ ok: true }`, or the refusal's code.
 * @example
 * checkVoiceTerms(VOICE_PROVIDER_TERMS.elevenlabs, "eu", { minor: true, zeroRetention: false, region: "eu" }); // minor
 */
export function checkVoiceTerms(
  terms: VoiceProviderTerms,
  served: string,
  facts: VoiceTermsFacts,
): { readonly ok: true } | { readonly ok: false; readonly code: "minor" | "retention" | "region" } {
  if (facts.minor) return { ok: false, code: "minor" };
  if (facts.zeroRetention && !terms.zeroRetention) return { ok: false, code: "retention" };
  if (facts.region !== undefined && (served !== facts.region || !terms.regions.includes(served)))
    return { ok: false, code: "region" };
  return { ok: true };
}

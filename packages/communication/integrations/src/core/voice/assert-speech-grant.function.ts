/**
 * Stackra file contract:
 * Purpose: `assertSpeechGrant(request)`, the check a kit speech driver runs first: the request must carry a grant this
 *          package minted, so a driver loaded straight from the `ConnectionStore` (skipping the session's facts and the
 *          metering) refuses to run.
 * Boundary: pure apart from reading the module-private set of minted grants; a hand-built object or a cast fails.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27).
 */
import type { SpeechGrant } from "#contracts/voice/speech-grant.type";
import { SPEECH_GRANTS } from "#core/voice/speech-grants.constant";

/**
 * Throws unless the request carries a minted grant.
 *
 * @param request - the request a driver received.
 * @throws Error `speech_not_granted` without a minted grant.
 * @example
 * assertSpeechGrant(request); // first line of a kit driver's listen and speak
 */
export function assertSpeechGrant(request: { readonly grant?: SpeechGrant }): void {
  if (request.grant === undefined || !SPEECH_GRANTS.has(request.grant))
    throw new Error("speech_not_granted");
}

/**
 * Stackra file contract:
 * Purpose: `mintSpeechGrant()`, the grant `SpeechService` puts on each request it hands a speech driver, once it has
 *          checked the session's facts and while it meters the stream.
 * Boundary: not exported from the package: only `SpeechService` and the `./testing` entry (tests, the bake-off) mint.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27).
 */
import type { SpeechGrant } from "#contracts/voice/speech-grant.type";
import { SPEECH_GRANTS } from "#core/voice/speech-grants.constant";

/**
 * A fresh grant.
 *
 * @returns a grant `assertSpeechGrant` accepts.
 * @example
 * const granted = { ...request, grant: mintSpeechGrant() };
 */
export function mintSpeechGrant(): SpeechGrant {
  const grant = Object.freeze({}) as unknown as SpeechGrant;
  SPEECH_GRANTS.add(grant);
  return grant;
}

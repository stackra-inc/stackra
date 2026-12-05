/**
 * Stackra file contract:
 * Purpose: `testSpeechGrant()`, a speech grant for code that calls a speech driver without `SpeechService`: a driver's
 *          own tests and the bake-off's owner-run script, which scores providers on consented or synthetic clips
 *          outside every repository.
 * Boundary: test support only, in the `./testing` entry that production code never imports; a request with this grant
 *           skips the session's facts and metering, which is why nothing else may mint one.
 * Runtime: node
 * Governing contract: ADR 0538 (decisions 5, 26 and 27); ADR 0269 (decision 3).
 */
import type { SpeechGrant } from "#contracts/voice/speech-grant.type";
import { mintSpeechGrant } from "#core/voice/mint-speech-grant.function";

/**
 * A grant for a direct, test-only driver call.
 *
 * @returns a grant the kit's drivers accept.
 * @example
 * await collect(driver.listen(audio, { ...request, grant: testSpeechGrant() }));
 */
export function testSpeechGrant(): SpeechGrant {
  return mintSpeechGrant();
}

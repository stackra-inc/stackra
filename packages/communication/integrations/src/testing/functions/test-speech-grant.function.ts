/**
 * Stackra file contract:
 * Purpose: `testSpeechGrant()`, a speech grant for code that calls a speech driver without `SpeechService`: a driver's
 *          own tests and the bake-off's owner-run script, which scores providers on consented or synthetic clips
 *          outside every repository.
 * Boundary: test support only, in the `./testing` entry; a request with this grant skips the session's facts and
 *           metering, which is why nothing else may mint one. Fenced out of production at run time: it refuses
 *           (`CloudSpeechRefusedError`, reason `test_grant_outside_tests`) unless a test runner runs it (`VITEST` set,
 *           or `NODE_ENV` `test`) or the owner starts the bake-off with `STACKRA_SPEECH_BAKEOFF=1` on its command
 *           line. A guard test in this package also fails when a file outside tests, `testing/` and `scripts/`
 *           imports this entry.
 * Runtime: node
 * Governing contract: ADR 0538 (decisions 5, 26 and 27; phase 3 amendment, final check F-L2); ADR 0269 (decision 3).
 */
import type { SpeechGrant } from "#contracts/voice/speech-grant.type";
import { CloudSpeechRefusedError } from "#core/errors/cloud-speech-refused.error";
import { mintSpeechGrant } from "#core/voice/mint-speech-grant.function";

/**
 * A grant for a direct, test-only driver call.
 *
 * @returns a grant the kit's drivers accept.
 * @throws CloudSpeechRefusedError outside a test runner and the owner's bake-off run.
 * @example
 * await collect(driver.listen(audio, { ...request, grant: testSpeechGrant() }));
 */
export function testSpeechGrant(): SpeechGrant {
  const env = globalThis.process?.env ?? {};
  const underTest = env.VITEST !== undefined || env.NODE_ENV === "test";
  // The bake-off is the one non-test caller, and the owner opts in on its command line.
  if (!underTest && env.STACKRA_SPEECH_BAKEOFF !== "1")
    throw CloudSpeechRefusedError.create({ reason: "test_grant_outside_tests" });
  return mintSpeechGrant();
}

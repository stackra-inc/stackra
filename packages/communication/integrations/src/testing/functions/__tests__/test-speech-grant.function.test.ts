/**
 * Stackra file contract:
 * Purpose: unit tests of `testSpeechGrant`: it mints under a test runner and in the owner's opted-in bake-off run, and
 *          refuses anywhere else, so a production process that imports `./testing` gets no grant (final check F-L2).
 * Boundary: test only; the environment is stubbed per test and restored after each.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (phase 3 amendment, final check F-L2).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { assertSpeechGrant } from "#core/voice/assert-speech-grant.function";
import { testSpeechGrant } from "#testing/functions/test-speech-grant.function";

/** Stubs a production process: no test runner, `NODE_ENV` production, no bake-off opt-in. */
function production(): void {
  vi.stubEnv("VITEST", undefined);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("STACKRA_SPEECH_BAKEOFF", undefined);
}

describe("testSpeechGrant", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mints a grant the drivers accept under the test runner", () => {
    expect(() => assertSpeechGrant({ grant: testSpeechGrant() })).not.toThrow();
  });

  it("refuses in a production process", () => {
    production();
    expect(() => testSpeechGrant()).toThrow(
      expect.objectContaining({ reason: "test_grant_outside_tests" }),
    );
  });

  it("mints in the owner's bake-off run, opted in on its command line", () => {
    production();
    vi.stubEnv("STACKRA_SPEECH_BAKEOFF", "1");
    expect(() => assertSpeechGrant({ grant: testSpeechGrant() })).not.toThrow();
  });
});

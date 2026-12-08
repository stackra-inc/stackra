/**
 * Stackra file contract:
 * Purpose: unit test of `deviceProofPayload` (STA-3682): the prefix, the challenge and the trimmed, lower-cased subject.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3682.
 */
import { describe, expect, it } from "@stackra/testing";

import { deviceProofPayload } from "#core/functions/device-proof-payload.function";

describe("deviceProofPayload", () => {
  it("binds the prefix, the challenge and the normalised subject", () => {
    expect(deviceProofPayload("stackra-device-proof", "c1", " Rana@Acme.Example ")).toBe(
      "stackra-device-proof:c1:rana@acme.example",
    );
  });
});

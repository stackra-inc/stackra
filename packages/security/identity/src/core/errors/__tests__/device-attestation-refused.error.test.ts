/**
 * Stackra file contract:
 * Purpose: unit test of `DeviceAttestationRefusedError` (STA-3682): a `Forbidden` refusal
 *          (`device_attestation_refused`), not retryable, with no details.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0140; STA-3682.
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { DeviceAttestationRefusedError } from "#core/errors/device-attestation-refused.error";

describe("DeviceAttestationRefusedError", () => {
  it("is a Forbidden refusal with no details", () => {
    const error = DeviceAttestationRefusedError.create();
    expect(isRefusal(error)).toBe(true);
    expect(error.code).toBe("device_attestation_refused");
    expect(error.kind).toBe(ErrorKind.Forbidden);
    expect(error.retryable).toBe(false);
    expect(error.details).toEqual({});
  });
});

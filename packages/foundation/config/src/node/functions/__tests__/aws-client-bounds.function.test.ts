/**
 * Stackra file contract:
 * Purpose: unit tests of `awsClientBounds`: the request timeout is the configured one and throws, the connection
 *          timeout is 3 seconds, the attempts are the cap given, and a timeout or attempts that make no sense are a
 *          `RangeError`.
 * Boundary: test only; a pure function, nothing to stub.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0260 (amendment 2026-12-09, decision O6, STA-3923).
 */
import { describe, expect, it } from "@stackra/testing";

import { awsClientBounds } from "#node/functions/aws-client-bounds.function";

describe("awsClientBounds", () => {
  it("bounds the request by the configured timeout and the attempts by the cap", () => {
    expect(awsClientBounds(2500, 3)).toEqual({
      maxAttempts: 3,
      requestHandler: {
        connectionTimeout: 3000,
        requestTimeout: 2500,
        throwOnRequestTimeout: true,
      },
    });
  });

  it.each([
    [0, 2],
    [-1, 2],
    [Number.NaN, 2],
    [1000, 0],
    [1000, 1.5],
  ])("refuses a timeout of %s with %s attempts", (timeoutMs, attempts) => {
    expect(() => awsClientBounds(timeoutMs, attempts)).toThrow(RangeError);
  });
});

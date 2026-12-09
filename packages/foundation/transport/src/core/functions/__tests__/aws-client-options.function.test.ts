/**
 * Stackra file contract:
 * Purpose: unit tests of `awsClientOptions`: the configured request timeout and the default connection timeout and
 *          attempts become the SDK's milliseconds and `maxAttempts`, with `throwOnRequestTimeout` on; explicit values
 *          win; a zero timeout and bad attempts are refused.
 * Boundary: test only; pure values, no AWS SDK.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0260 (amendment 2026-12-09, decision O6, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { awsClientOptions } from "#core/functions/aws-client-options.function";

describe("awsClientOptions", () => {
  it("bounds the client with the configured timeout and the defaults", () => {
    expect(awsClientOptions({ timeout: Duration.seconds(10) })).toEqual({
      maxAttempts: 2,
      requestHandler: {
        connectionTimeout: 3000,
        requestTimeout: 10_000,
        throwOnRequestTimeout: true,
      },
    });
  });

  it("takes an explicit connection timeout and attempts", () => {
    expect(
      awsClientOptions({
        timeout: Duration.seconds(5),
        connectTimeout: Duration.seconds(1),
        attempts: 3,
      }),
    ).toEqual({
      maxAttempts: 3,
      requestHandler: {
        connectionTimeout: 1000,
        requestTimeout: 5000,
        throwOnRequestTimeout: true,
      },
    });
  });

  it("refuses a zero timeout and bad attempts", () => {
    expect(() => awsClientOptions({ timeout: Duration.seconds(0) })).toThrow(RangeError);
    expect(() => awsClientOptions({ timeout: Duration.seconds(1), attempts: 0 })).toThrow(
      RangeError,
    );
    expect(() => awsClientOptions({ timeout: Duration.seconds(1), attempts: 1.5 })).toThrow(
      RangeError,
    );
  });
});

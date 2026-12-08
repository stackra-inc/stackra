/**
 * Stackra file contract:
 * Purpose: unit tests of `AppleAppAttestOptions`, `AppleAppAttestConfig` and `APPLE_APP_ATTEST_CONFIG_SCHEMA`
 *          (STA-3682): the shape is registered with the shipped schema with equal defaults (no App ID, production keys
 *          only), and an App ID must be a team id, a dot and a bundle id.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 26); STA-3682.
 */
import { describe, expect, it } from "@stackra/testing";
import { Schema, schemaOf } from "@stackra/validation";

import { APPLE_APP_ATTEST_CONFIG_SCHEMA } from "#core/constants/apple-app-attest-config-schema.constant";
import { AppleAppAttestOptions } from "#core/schemas/apple-app-attest-options.schema";

describe("AppleAppAttestOptions", () => {
  it("is a shape registered with the shipped schema, with equal defaults", () => {
    expect(new AppleAppAttestOptions()).toBeInstanceOf(Schema);
    expect(schemaOf(AppleAppAttestOptions)).toBe(APPLE_APP_ATTEST_CONFIG_SCHEMA);
    expect({ ...new AppleAppAttestOptions() }).toEqual(APPLE_APP_ATTEST_CONFIG_SCHEMA.parse({}));
  });

  it("takes a team id and a bundle id", () => {
    expect(
      APPLE_APP_ATTEST_CONFIG_SCHEMA.safeParse({ appId: "ABCDE12345.com.acme.app" }).success,
    ).toBe(true);
    expect(APPLE_APP_ATTEST_CONFIG_SCHEMA.safeParse({ appId: "com.acme.app" }).success).toBe(false);
  });
});

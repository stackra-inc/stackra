/**
 * Stackra file contract:
 * Purpose: unit tests of `DeviceAttestationOptions`, `DeviceAttestationConfig` and `DEVICE_ATTESTATION_CONFIG_SCHEMA`
 *          (STA-3682): the shape is registered with the shipped schema with equal defaults (monitor mode), and an
 *          unknown mode is refused.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 26); STA-3682.
 */
import { buildConfig } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";
import { Schema, schemaOf } from "@stackra/validation";

import { DeviceAttestationConfig } from "#config/device-attestation.config";
import { DEVICE_ATTESTATION_CONFIG_SCHEMA } from "#core/constants/device-attestation-config-schema.constant";
import { DeviceAttestationOptions } from "#core/schemas/device-attestation-options.schema";

describe("DeviceAttestationOptions", () => {
  it("is a shape registered with the shipped schema, with equal defaults", () => {
    expect(new DeviceAttestationOptions()).toBeInstanceOf(Schema);
    expect(schemaOf(DeviceAttestationOptions)).toBe(DEVICE_ATTESTATION_CONFIG_SCHEMA);
    expect({ ...new DeviceAttestationOptions() }).toEqual(
      DEVICE_ATTESTATION_CONFIG_SCHEMA.parse({}),
    );
  });

  it("takes the three modes and nothing else", () => {
    expect(buildConfig(DeviceAttestationConfig, { values: { mode: "enforce" } }).mode).toBe(
      "enforce",
    );
    expect(DEVICE_ATTESTATION_CONFIG_SCHEMA.safeParse({ mode: "block" }).success).toBe(false);
  });
});

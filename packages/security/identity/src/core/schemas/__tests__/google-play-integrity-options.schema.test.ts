/**
 * Stackra file contract:
 * Purpose: unit tests of `GooglePlayIntegrityOptions`, `GooglePlayIntegrityConfig` and
 *          `GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA` (STA-3682): the shape is registered with the shipped schema with equal
 *          defaults (no package, no key, five minutes, Play-recognised apps only, five seconds), a package must be an
 *          Android application id, and the key is read from the `IDENTITY_PLAY_INTEGRITY_SERVICE_ACCOUNT` secret.
 * Boundary: test only; a one-name secret store stands in for the vault.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 26); ADR 0173; STA-3682.
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { describe, expect, it } from "@stackra/testing";
import { Schema, schemaOf } from "@stackra/validation";

import { GooglePlayIntegrityConfig } from "#config/google-play-integrity.config";
import { GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA } from "#core/constants/google-play-integrity-config-schema.constant";
import { GooglePlayIntegrityOptions } from "#core/schemas/google-play-integrity-options.schema";

describe("GooglePlayIntegrityOptions", () => {
  it("is a shape registered with the shipped schema, with equal defaults", () => {
    expect(new GooglePlayIntegrityOptions()).toBeInstanceOf(Schema);
    expect(schemaOf(GooglePlayIntegrityOptions)).toBe(GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA);
    expect({ ...new GooglePlayIntegrityOptions() }).toEqual(
      GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA.parse({}),
    );
  });

  it("takes an Android application id or nothing", () => {
    expect(
      GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA.safeParse({ packageName: "com.acme.app" }).success,
    ).toBe(true);
    expect(GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA.safeParse({ packageName: "" }).success).toBe(true);
    expect(GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA.safeParse({ packageName: "acme" }).success).toBe(
      false,
    );
    expect(
      GOOGLE_PLAY_INTEGRITY_CONFIG_SCHEMA.safeParse({ packageName: "com.1acme" }).success,
    ).toBe(false);
  });

  it("reads the service account key from its secret", () => {
    const secrets = new (class extends SecretStore {
      get(name: string): string | undefined {
        return name === "IDENTITY_PLAY_INTEGRITY_SERVICE_ACCOUNT" ? "{}" : undefined;
      }
    })();
    expect(buildConfig(GooglePlayIntegrityConfig, { secrets }).serviceAccount).toBe("{}");
    expect(buildConfig(GooglePlayIntegrityConfig).serviceAccount).toBe("");
  });
});

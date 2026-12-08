/**
 * Stackra file contract:
 * Purpose: unit tests of `StoreReviewSignInOptions`, `StoreReviewSignInConfig` and
 *          `STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA`: the shape is registered with the shipped schema with equal defaults
 *          (off), the address must be an email or empty, and the code comes from the `IDENTITY_STORE_REVIEW_CODE`
 *          secret, never from a config value.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 26); ADR 0173; STA-3694.
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { describe, expect, it } from "@stackra/testing";
import { Schema, schemaOf } from "@stackra/validation";

import { StoreReviewSignInConfig } from "#config/store-review-sign-in.config";
import { STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA } from "#core/constants/store-review-sign-in-config-schema.constant";
import { StoreReviewSignInOptions } from "#core/schemas/store-review-sign-in-options.schema";

describe("StoreReviewSignInOptions", () => {
  it("is a shape registered with the shipped schema, with equal defaults", () => {
    expect(new StoreReviewSignInOptions()).toBeInstanceOf(Schema);
    expect(schemaOf(StoreReviewSignInOptions)).toBe(STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA);
    expect({ ...new StoreReviewSignInOptions() }).toEqual(
      STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA.parse({}),
    );
  });

  it("takes an email or nothing as the address", () => {
    expect(
      STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA.parse({ address: " Review@Acme.Example " }).address,
    ).toBe("review@acme.example");
    expect(STORE_REVIEW_SIGN_IN_CONFIG_SCHEMA.safeParse({ address: "not an email" }).success).toBe(
      false,
    );
  });

  it("fills the code from its secret", () => {
    const secrets = new (class extends SecretStore {
      get(name: string): string | undefined {
        return name === "IDENTITY_STORE_REVIEW_CODE" ? "482913" : undefined;
      }
    })();
    expect(buildConfig(StoreReviewSignInConfig, { secrets }).code).toBe("482913");
  });
});

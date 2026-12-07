/**
 * Stackra file contract:
 * Purpose: unit tests of `ServiceTokensOptions`, `ServiceTokensConfig` and `SERVICE_TOKENS_CONFIG_SCHEMA`: the shape is
 *          registered with the shipped schema and its initializers equal the shipped defaults (the `zitadel` driver,
 *          no issuer, the two default secret names); the driver is one of this package's `ServiceTokens` drivers; a
 *          secret is a name, never a value; and the issuer is empty or an http(s) URL.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 26); ADR 0173; ADR 0209 (decision 3); STA-3567.
 */
import { buildConfig } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";
import { Schema, schemaOf } from "@stackra/validation";

import { ServiceTokensConfig } from "#config/service-tokens.config";
import { SERVICE_TOKENS_CONFIG_SCHEMA } from "#core/constants/service-tokens-config-schema.constant";
import { ServiceTokensOptions } from "#core/schemas/service-tokens-options.schema";

describe("ServiceTokensOptions", () => {
  it("is a shape registered with the shipped schema, with equal defaults", () => {
    expect(new ServiceTokensOptions()).toBeInstanceOf(Schema);
    expect(schemaOf(ServiceTokensOptions)).toBe(SERVICE_TOKENS_CONFIG_SCHEMA);
    expect({ ...new ServiceTokensOptions() }).toEqual(SERVICE_TOKENS_CONFIG_SCHEMA.parse({}));
    expect(SERVICE_TOKENS_CONFIG_SCHEMA.parse({})).toEqual({
      driver: "zitadel",
      issuer: "",
      keySecret: "IDENTITY_SERVICE_ACCOUNT_KEY",
      credentialsSecret: "IDENTITY_SERVICE_CLIENT_CREDENTIALS",
      skewSeconds: 60,
      timeoutSeconds: 10,
    });
  });

  it("selects the client-credentials fallback by configuration", () => {
    expect(
      buildConfig(ServiceTokensConfig, { values: { driver: "client_credentials" } }).driver,
    ).toBe("client_credentials");
    expect(SERVICE_TOKENS_CONFIG_SCHEMA.safeParse({ driver: "oauth" }).success).toBe(false);
  });

  it("takes secret names only, and an empty or http(s) issuer", () => {
    for (const value of [
      { keySecret: "-----BEGIN RSA PRIVATE KEY-----" },
      { credentialsSecret: '{"clientId":"x"}' },
      { issuer: "id.example.test" },
    ])
      expect(SERVICE_TOKENS_CONFIG_SCHEMA.safeParse(value).success).toBe(false);
    expect(SERVICE_TOKENS_CONFIG_SCHEMA.parse({ issuer: "https://id.example.test" }).issuer).toBe(
      "https://id.example.test",
    );
  });
});

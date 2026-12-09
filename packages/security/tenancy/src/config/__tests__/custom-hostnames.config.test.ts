/**
 * Stackra file contract:
 * Purpose: unit tests of `CustomHostnamesConfig` (STA-3549): the shipped zod defaults equal `CustomHostnamesOptions`'
 *          initializers (the `memory` driver, no zone, no token, Cloudflare's v4 API, TLS 1.2, 15 seconds), the token
 *          is read from the secret store by name only, and an unknown driver or TLS version is refused.
 * Boundary: test only; builds the configuration with `buildConfig`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0294 (decisions 19 and 26); STA-3549.
 */
import { buildConfig, ConfigInvalidError } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { describe, expect, it } from "@stackra/testing";

import { CustomHostnamesConfig } from "#config/custom-hostnames.config";
import { CUSTOM_HOSTNAMES_CONFIG_SCHEMA } from "#core/constants/custom-hostnames-config-schema.constant";
import { CustomHostnamesOptions } from "#core/schemas/custom-hostnames-options.schema";

/** Holds the API token. */
class TokenSecrets extends SecretStore {
  get(name: string): string | undefined {
    return name === "TENANCY_CLOUDFLARE_API_TOKEN" ? "cf_token_1" : undefined;
  }
}

describe("CustomHostnamesConfig", () => {
  it("ships defaults equal to the options' initializers", () => {
    const defaults = new CustomHostnamesOptions();
    expect(CUSTOM_HOSTNAMES_CONFIG_SCHEMA.parse({})).toEqual({
      driver: defaults.driver,
      zoneId: defaults.zoneId,
      apiToken: defaults.apiToken,
      apiBaseUrl: defaults.apiBaseUrl,
      minTlsVersion: defaults.minTlsVersion,
      timeoutSeconds: defaults.timeoutSeconds,
      environment: defaults.environment,
    });
    expect(defaults.driver).toBe("memory");
  });

  it("reads the token from the secret store", () => {
    const config = buildConfig(CustomHostnamesConfig, {
      values: { driver: "cloudflare", zoneId: "zone1" },
      secrets: new TokenSecrets(),
    });
    expect([config.driver, config.zoneId, config.apiToken]).toEqual([
      "cloudflare",
      "zone1",
      "cf_token_1",
    ]);
  });

  it("refuses an unknown driver or TLS version", () => {
    expect(CUSTOM_HOSTNAMES_CONFIG_SCHEMA.safeParse({ driver: "route53" }).success).toBe(false);
    expect(CUSTOM_HOSTNAMES_CONFIG_SCHEMA.safeParse({ minTlsVersion: "1.0" }).success).toBe(false);
  });
});

/** The paths `buildConfig` refuses in `environment` with `values`, or none when it builds. */
function refusedIn(environment: string, values: object = {}): string[] {
  try {
    buildConfig(CustomHostnamesConfig, { env: { STACKRA_ENVIRONMENT: environment }, values });
    return [];
  } catch (error) {
    if (!(error instanceof ConfigInvalidError)) throw error;
    return error.issues.map((issue) => issue.path);
  }
}

describe("CustomHostnamesConfig outside dev and test (ADR 0541 amendment of 2026-12-09, STA-3944)", () => {
  it.each(["preview", "staging", "production"])(
    "refuses the dev-only default at boot in %s, naming the field",
    (environment) => {
      expect(refusedIn(environment)).toEqual(expect.arrayContaining(["driver"]));
    },
  );

  it.each(["dev", "test"])("keeps the dev-only default in %s", (environment) => {
    expect(refusedIn(environment)).toEqual([]);
  });

  it("boots a deployment that names a durable driver", () => {
    expect(
      refusedIn("production", { driver: "cloudflare" }).filter((path) => ["driver"].includes(path)),
    ).toEqual([]);
  });
});

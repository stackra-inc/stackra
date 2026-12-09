/**
 * Stackra file contract:
 * Purpose: unit tests of `IdentityStoresConfig`, `IdentityStoresOptions` and `IDENTITY_STORES_CONFIG_SCHEMA`: keyed
 *          `identity.identity_stores`, defaults equal to the initializers (`memory` for every store, `dev`), the driver
 *          names typed and closed (`service` for API keys only), and the boot refusal of a `memory` store outside
 *          `dev` and `test` (ADR 0541 decision 5), judged on the one environment reader's closed list, from the runtime
 *          only: a value cannot set the environment, and a misspelt one fails (STA-2844).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 1, 5 and 7.4); ADR 0294 (decisions 4, 19, 20 and 26);
 *                     ADR 0266 (decision 2); ADR 0296 (amendment 2026-11-26); STA-2844.
 */
import { buildConfig, ConfigInvalidError, configKey, StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Enum } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";

import { IdentityStoresConfig } from "#config/identity-stores.config";
import type { ApiKeyStore } from "#contracts/ports/api-key-store.port";
import type { AutomationPrincipals } from "#contracts/ports/automation-principals.port";
import type { ServicePrincipals } from "#contracts/ports/service-principals.port";
import { IDENTITY_STORES_CONFIG_SCHEMA } from "#core/constants/identity-stores-config-schema.constant";
import { IdentityStoresOptions } from "#core/schemas/identity-stores-options.schema";

/** Every store on a durable driver. */
const DURABLE = {
  apiKeys: "postgres",
  servicePrincipals: "postgres",
  automationPrincipals: "postgres",
} as const;

/** The issues `build` fails with, or none. */
function issuesOf(build: () => unknown): ConfigInvalidError["issues"] {
  try {
    build();
  } catch (error) {
    return (error as ConfigInvalidError).issues;
  }
  return [];
}

describe("IdentityStoresConfig", () => {
  it("is keyed identity.identity_stores with memory defaults and the configured service principals", () => {
    expect(configKey(IdentityStoresConfig, "identity")).toBe("identity.identity_stores");
    expect(schemaOf(IdentityStoresOptions)).toBe(IDENTITY_STORES_CONFIG_SCHEMA);
    expect({ ...new IdentityStoresOptions() }).toEqual(IDENTITY_STORES_CONFIG_SCHEMA.parse({}));
    expect(IDENTITY_STORES_CONFIG_SCHEMA.parse({})).toEqual({
      apiKeys: "memory",
      servicePrincipals: "config",
      automationPrincipals: "memory",
      environment: "dev",
    });
  });

  it("types and closes the driver names", () => {
    expectTypeOf<DriverName<ApiKeyStore>>().toEqualTypeOf<"memory" | "postgres" | "service">();
    expectTypeOf<DriverName<ServicePrincipals>>().toEqualTypeOf<"config" | "memory" | "postgres">();
    expectTypeOf<DriverName<AutomationPrincipals>>().toEqualTypeOf<"memory" | "postgres">();
    expect(() =>
      buildConfig(IdentityStoresConfig, {
        values: { servicePrincipals: "service" as never },
      }),
    ).toThrow(ConfigInvalidError);
    expect(() =>
      buildConfig(IdentityStoresConfig, {
        values: { apiKeys: "mysql" as never },
      }),
    ).toThrow(ConfigInvalidError);
  });

  it("reads the running environment from STACKRA_ENVIRONMENT, dev when unset", () => {
    expect(buildConfig(IdentityStoresConfig).environment).toBe("dev");
    expect(
      buildConfig(IdentityStoresConfig, { env: { STACKRA_ENVIRONMENT: "test" } }).environment,
    ).toBe("test");
  });

  it.each(["preview", "staging", "production"])(
    "refuses the memory stores at boot in %s, naming each field",
    (environment) => {
      const build = () =>
        buildConfig(IdentityStoresConfig, { env: { STACKRA_ENVIRONMENT: environment } });
      expect(build).toThrow(ConfigInvalidError);
      const issues = issuesOf(build);
      expect(issues.map(({ path }) => path)).toEqual(["apiKeys", "automationPrincipals"]);
      expect(issues[0]?.message).toContain(`${environment} refuses it`);
      expect(issues[0]?.message).toContain("config.identity.identity_stores.apiKeys");
      expect(issues[0]?.message).toContain("hashes of the issued API keys");
      expect(issues[1]?.message).toContain("automation principals");
    },
  );

  it("refuses a deployed environment that keeps only one store in memory", () => {
    expect(() =>
      buildConfig(IdentityStoresConfig, {
        env: { STACKRA_ENVIRONMENT: "production" },
        values: { ...DURABLE, servicePrincipals: "memory" },
      }),
    ).toThrow(/servicePrincipals: the memory driver keeps the service principals/);
  });

  it("boots production with the configured service principals by default (STA-3565)", () => {
    const config = buildConfig(IdentityStoresConfig, {
      env: { STACKRA_ENVIRONMENT: "production" },
      values: { apiKeys: "postgres", automationPrincipals: "postgres" },
    });
    expect(config.servicePrincipals).toBe("config");
  });

  it.each(["preview", "staging", "production"])(
    "boots %s with every store durable",
    (environment) => {
      const config = buildConfig(IdentityStoresConfig, {
        env: { STACKRA_ENVIRONMENT: environment },
        values: DURABLE,
      });
      expect([
        config.environment,
        config.apiKeys,
        config.servicePrincipals,
        config.automationPrincipals,
      ]).toEqual([environment, "postgres", "postgres", "postgres"]);
    },
  );

  it("boots production with the API keys read from the identity service", () => {
    const config = buildConfig(IdentityStoresConfig, {
      env: { STACKRA_ENVIRONMENT: "production" },
      values: { ...DURABLE, apiKeys: "service" },
    });
    expect(config.apiKeys).toBe("service");
  });

  it.each(["dev", "test"])("keeps the memory stores in %s", (environment) => {
    const config = buildConfig(IdentityStoresConfig, { env: { STACKRA_ENVIRONMENT: environment } });
    expect([config.apiKeys, config.servicePrincipals, config.automationPrincipals]).toEqual([
      "memory",
      "config",
      "memory",
    ]);
  });

  it("refuses an unknown environment instead of running it as dev", () => {
    expect(() =>
      buildConfig(IdentityStoresConfig, { env: { STACKRA_ENVIRONMENT: "prod" } }),
    ).toThrow(/environment: is not a Stackra environment.*\(STACKRA_ENVIRONMENT\)/);
  });

  it("judges the environment on the one closed list of @stackra/config (STA-2844)", () => {
    expectTypeOf<IdentityStoresOptions["environment"]>().toEqualTypeOf<StackraEnvironment>();
    expect(IDENTITY_STORES_CONFIG_SCHEMA.shape.environment.unwrap().options).toEqual(
      Enum.values(StackraEnvironment),
    );
  });

  it("never takes the environment from a value, so runway cannot make production read as dev", () => {
    expect(() =>
      buildConfig(IdentityStoresConfig, {
        env: { STACKRA_ENVIRONMENT: "production" },
        values: { environment: "dev", ...DURABLE },
      }),
    ).toThrow(/environment: is safety-critical: it is read from STACKRA_ENVIRONMENT/);
  });
});

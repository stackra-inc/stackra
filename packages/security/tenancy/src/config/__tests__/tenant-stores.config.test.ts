/**
 * Stackra file contract:
 * Purpose: unit tests of `TenantStoresConfig`, `TenantStoresOptions` and `TENANT_STORES_CONFIG_SCHEMA`: keyed
 *          `tenancy.tenant_stores`, defaults equal to the initializers (`memory` for both stores, `dev`), the driver names
 *          typed and closed, and the boot refusal of a `memory` store outside `dev` and `test` (ADR 0541 decision 5),
 *          judged on the one environment reader's closed list, from the runtime only: a value cannot set the
 *          environment, and a misspelt one fails (STA-2844).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 1 and 5); ADR 0294 (decisions 4, 19, 20 and 26); ADR
 *                     0266 (decision 2); ADR 0296 (amendment 2026-11-26); STA-2844.
 */
import { buildConfig, ConfigInvalidError, configKey, StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Enum } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";

import { TenantStoresConfig } from "#config/tenant-stores.config";
import type { TenantMembers } from "#contracts/ports/tenant-members.port";
import { TENANT_STORES_CONFIG_SCHEMA } from "#core/constants/tenant-stores-config-schema.constant";
import type { TenantDirectory } from "#core/ports/tenant-directory.port";
import { TenantStoresOptions } from "#core/schemas/tenant-stores-options.schema";

/** A production build whose values (a runway block, a test) claim `dev`. */
const buildDevValueInProduction = () =>
  buildConfig(TenantStoresConfig, {
    env: { STACKRA_ENVIRONMENT: "production" },
    values: { environment: "dev", directory: "postgres", members: "postgres" },
  });

/** The issues `build` fails with, or none. */
function issuesOf(build: () => unknown): ConfigInvalidError["issues"] {
  try {
    build();
  } catch (error) {
    return (error as ConfigInvalidError).issues;
  }
  return [];
}

describe("TenantStoresConfig", () => {
  it("is keyed tenancy.tenant_stores with memory defaults", () => {
    expect(configKey(TenantStoresConfig, "tenancy")).toBe("tenancy.tenant_stores");
    expect(schemaOf(TenantStoresOptions)).toBe(TENANT_STORES_CONFIG_SCHEMA);
    expect({ ...new TenantStoresOptions() }).toEqual(TENANT_STORES_CONFIG_SCHEMA.parse({}));
    expect(TENANT_STORES_CONFIG_SCHEMA.parse({})).toEqual({
      directory: "memory",
      members: "memory",
      environment: "dev",
    });
  });

  it("types and closes the driver names", () => {
    expectTypeOf<DriverName<TenantDirectory>>().toEqualTypeOf<"memory" | "postgres">();
    expectTypeOf<DriverName<TenantMembers>>().toEqualTypeOf<"memory" | "postgres">();
    expect(() =>
      buildConfig(TenantStoresConfig, {
        values: { directory: "mysql" as DriverName<TenantDirectory> },
      }),
    ).toThrow(ConfigInvalidError);
  });

  it("reads the running environment from STACKRA_ENVIRONMENT, dev when unset", () => {
    expect(buildConfig(TenantStoresConfig).environment).toBe("dev");
    expect(
      buildConfig(TenantStoresConfig, { env: { STACKRA_ENVIRONMENT: "test" } }).environment,
    ).toBe("test");
  });

  it.each(["preview", "staging", "production"])(
    "refuses the memory stores at boot in %s, naming each field",
    (environment) => {
      const build = () =>
        buildConfig(TenantStoresConfig, { env: { STACKRA_ENVIRONMENT: environment } });
      expect(build).toThrow(ConfigInvalidError);
      const issues = issuesOf(build);
      expect(issues.map(({ path }) => path)).toEqual(["directory", "members"]);
      expect(issues[0]?.message).toContain(`${environment} refuses it`);
      expect(issues[0]?.message).toContain("config.tenancy.tenant_stores.directory");
      expect(issues[1]?.message).toContain("members and invitations");
    },
  );

  it("refuses a deployed environment that keeps only one store in memory", () => {
    expect(() =>
      buildConfig(TenantStoresConfig, {
        env: { STACKRA_ENVIRONMENT: "production" },
        values: { directory: "postgres" },
      }),
    ).toThrow(/members: the memory store keeps each tenant's members/);
  });

  it.each(["preview", "staging", "production"])(
    "boots %s with both stores in postgres",
    (environment) => {
      const config = buildConfig(TenantStoresConfig, {
        env: { STACKRA_ENVIRONMENT: environment },
        values: { directory: "postgres", members: "postgres" },
      });
      expect([config.environment, config.directory, config.members]).toEqual([
        environment,
        "postgres",
        "postgres",
      ]);
    },
  );

  it.each(["dev", "test"])("keeps the memory stores in %s", (environment) => {
    const config = buildConfig(TenantStoresConfig, { env: { STACKRA_ENVIRONMENT: environment } });
    expect([config.directory, config.members]).toEqual(["memory", "memory"]);
  });

  it("refuses an unknown environment instead of running it as dev", () => {
    expect(() => buildConfig(TenantStoresConfig, { env: { STACKRA_ENVIRONMENT: "prod" } })).toThrow(
      /environment: is not a Stackra environment.*\(STACKRA_ENVIRONMENT\)/,
    );
  });

  it("judges the environment on the one closed list of @stackra/config (STA-2844)", () => {
    expectTypeOf<TenantStoresOptions["environment"]>().toEqualTypeOf<StackraEnvironment>();
    expect(TENANT_STORES_CONFIG_SCHEMA.shape.environment.unwrap().options).toEqual(
      Enum.values(StackraEnvironment),
    );
  });

  it("never takes the environment from a value, so runway cannot make production read as dev", () => {
    expect(buildDevValueInProduction).toThrow(
      /environment: is safety-critical: it is read from STACKRA_ENVIRONMENT/,
    );
  });
});

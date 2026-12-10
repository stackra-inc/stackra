/**
 * Stackra file contract:
 * Purpose: unit tests of `TenantStoresConfig`, `TenantStoresOptions` and `TENANT_STORES_CONFIG_SCHEMA`: keyed
 *          `tenancy.tenant_stores`, defaults equal to the initializers (`memory` for all six stores, `dev`), this
 *          package's driver names typed, the store fields open to a product's own driver name but never an empty one
 *          (ADR 0541, amendment of 2026-12-09; the container test is tenant-stores-product-driver.test.ts), and the
 *          boot refusal of a `memory` store outside `dev` and `test` (ADR 0541
 *          decision 5), each store on its own, judged on the one environment reader's closed list, from the runtime
 *          only: a value cannot set the environment, and a misspelt one fails (STA-2844).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 1 and 5, second slice; amendment of 2026-12-09); ADR
 *                     0294 (decisions 4, 19, 20 and 26); ADR 0266 (decision 2); ADR 0296 (amendment 2026-11-26);
 *                     STA-2844; STA-4009.
 */
import { buildConfig, ConfigInvalidError, configKey, StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Enum } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";

import { TenantStoresConfig } from "#config/tenant-stores.config";
import type { TenantMembers } from "#contracts/ports/tenant-members.port";
import type { TenantProfile } from "#contracts/ports/tenant-profile.port";
import { TENANT_STORES_CONFIG_SCHEMA } from "#core/constants/tenant-stores-config-schema.constant";
import type { TenantDirectory } from "#core/ports/tenant-directory.port";
import type { TenantPlacement } from "#core/ports/tenant-placement.port";
import type { TenantShares } from "#core/ports/tenant-shares.port";
import type { TenantTokens } from "#core/ports/tenant-tokens.port";
import { TenantStoresOptions } from "#core/schemas/tenant-stores-options.schema";

/** The six store fields, in the order the refusal names them. */
const STORES = ["directory", "members", "profile", "tokens", "placement", "shares"] as const;

/** Every store on `postgres`, as runway sets a deployed environment. */
const ALL_POSTGRES = Object.fromEntries(STORES.map((field) => [field, "postgres"])) as Record<
  (typeof STORES)[number],
  "postgres"
>;

/** The one field `field` on `memory`. */
const memoryOnly = (field: (typeof STORES)[number]) =>
  ({ [field]: "memory" }) as Partial<Record<(typeof STORES)[number], "memory">>;

/** A production build whose values (a runway block, a test) claim `dev`. */
const buildDevValueInProduction = () =>
  buildConfig(TenantStoresConfig, {
    env: { STACKRA_ENVIRONMENT: "production" },
    values: { environment: "dev", ...ALL_POSTGRES },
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
      profile: "memory",
      tokens: "memory",
      placement: "memory",
      shares: "memory",
      environment: "dev",
    });
  });

  it("types this package's driver names, and opens each store to a product's own driver name", () => {
    expectTypeOf<DriverName<TenantDirectory>>().toEqualTypeOf<"memory" | "postgres">();
    expectTypeOf<DriverName<TenantMembers>>().toEqualTypeOf<"memory" | "postgres">();
    expectTypeOf<DriverName<TenantProfile>>().toEqualTypeOf<"memory" | "postgres">();
    expectTypeOf<DriverName<TenantTokens>>().toEqualTypeOf<"memory" | "postgres">();
    expectTypeOf<DriverName<TenantPlacement>>().toEqualTypeOf<"memory" | "postgres">();
    expectTypeOf<DriverName<TenantShares>>().toEqualTypeOf<"memory" | "postgres">();
    // A product's own driver name passes the schema; the container checks it against the merged driver table.
    for (const field of STORES)
      expect(
        buildConfig(TenantStoresConfig, {
          values: { [field]: "records_scope_tokens" } as Partial<
            Record<(typeof STORES)[number], DriverName<TenantTokens>>
          >,
        })[field],
      ).toBe("records_scope_tokens");
    // An empty name is never a driver.
    expect(() =>
      buildConfig(TenantStoresConfig, { values: { directory: "" as DriverName<TenantDirectory> } }),
    ).toThrow(ConfigInvalidError);
  });

  it.each(["preview", "staging", "production"])(
    "boots %s with a product's own driver of a store, which counts as durable",
    (environment) => {
      const config = buildConfig(TenantStoresConfig, {
        env: { STACKRA_ENVIRONMENT: environment },
        values: { ...ALL_POSTGRES, tokens: "records_scope_tokens" as DriverName<TenantTokens> },
      });
      expect(config.tokens).toBe("records_scope_tokens");
      expect(config.directory).toBe("postgres");
    },
  );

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
      expect(issues.map(({ path }) => path)).toEqual([...STORES]);
      expect(issues[0]?.message).toContain(`${environment} refuses it`);
      expect(issues[0]?.message).toContain("config.tenancy.tenant_stores.directory");
      expect(issues[1]?.message).toContain("members and invitations");
      expect(issues[2]?.message).toContain("each tenant's profile");
      expect(issues[3]?.message).toContain("config.tenancy.tenant_stores.tokens");
      expect(issues[4]?.message).toContain("region and cell");
      expect(issues[5]?.message).toContain("cross-tenant shares");
    },
  );

  it.each(STORES)("refuses a deployed environment that keeps only %s in memory", (field) => {
    const build = () =>
      buildConfig(TenantStoresConfig, {
        env: { STACKRA_ENVIRONMENT: "production" },
        values: { ...ALL_POSTGRES, ...memoryOnly(field) },
      });
    expect(build).toThrow(ConfigInvalidError);
    expect(issuesOf(build).map(({ path }) => path)).toEqual([field]);
  });

  it.each(["preview", "staging", "production"])(
    "boots %s with every store in postgres",
    (environment) => {
      const config = buildConfig(TenantStoresConfig, {
        env: { STACKRA_ENVIRONMENT: environment },
        values: ALL_POSTGRES,
      });
      expect(config.environment).toBe(environment);
      expect(STORES.map((field) => config[field])).toEqual(STORES.map(() => "postgres"));
    },
  );

  it.each(["dev", "test"])("keeps the memory stores in %s", (environment) => {
    const config = buildConfig(TenantStoresConfig, { env: { STACKRA_ENVIRONMENT: environment } });
    expect(STORES.map((field) => config[field])).toEqual(STORES.map(() => "memory"));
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

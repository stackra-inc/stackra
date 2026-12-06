/**
 * Stackra file contract:
 * Purpose: unit tests of `IamStoresConfig`, `IamStoresOptions` and `IAM_STORES_CONFIG_SCHEMA`: keyed `iam.iam_stores`,
 *          defaults equal to the initializers (`memory` grants, `dev`), the driver names typed and closed, and the boot
 *          refusal of a `memory` store outside `dev` and `test` (ADR 0541 decision 5), judged on the one environment
 *          reader's closed list, from the runtime only: a value cannot set the environment, and a misspelt one fails
 *          (STA-2844).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 1, 5 and 7.3); ADR 0294 (decisions 4, 19, 20 and 26);
 *                     ADR 0266 (decision 2); ADR 0296 (amendment 2026-11-26); STA-2844.
 */
import { buildConfig, ConfigInvalidError, configKey, StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Enum } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";

import { IamStoresConfig } from "#config/iam-stores.config";
import type { RoleGrants } from "#contracts/ports/role-grants.port";
import { IAM_STORES_CONFIG_SCHEMA } from "#core/constants/iam-stores-config-schema.constant";
import { IamStoresOptions } from "#core/schemas/iam-stores-options.schema";

/** The issues `build` fails with, or none. */
function issuesOf(build: () => unknown): ConfigInvalidError["issues"] {
  try {
    build();
  } catch (error) {
    return (error as ConfigInvalidError).issues;
  }
  return [];
}

describe("IamStoresConfig", () => {
  it("is keyed iam.iam_stores with memory defaults", () => {
    expect(configKey(IamStoresConfig, "iam")).toBe("iam.iam_stores");
    expect(schemaOf(IamStoresOptions)).toBe(IAM_STORES_CONFIG_SCHEMA);
    expect({ ...new IamStoresOptions() }).toEqual(IAM_STORES_CONFIG_SCHEMA.parse({}));
    expect(IAM_STORES_CONFIG_SCHEMA.parse({})).toEqual({ grants: "memory", environment: "dev" });
  });

  it("types and closes the driver names", () => {
    expectTypeOf<DriverName<RoleGrants>>().toEqualTypeOf<"memory" | "postgres">();
    expect(() =>
      buildConfig(IamStoresConfig, { values: { grants: "mysql" as DriverName<RoleGrants> } }),
    ).toThrow(ConfigInvalidError);
  });

  it("reads the running environment from STACKRA_ENVIRONMENT, dev when unset", () => {
    expect(buildConfig(IamStoresConfig).environment).toBe("dev");
    expect(buildConfig(IamStoresConfig, { env: { STACKRA_ENVIRONMENT: "test" } }).environment).toBe(
      "test",
    );
  });

  it.each(["preview", "staging", "production"])(
    "refuses the memory grants store at boot in %s, naming the field and the runway key",
    (environment) => {
      const build = () =>
        buildConfig(IamStoresConfig, { env: { STACKRA_ENVIRONMENT: environment } });
      expect(build).toThrow(ConfigInvalidError);
      const issues = issuesOf(build);
      expect(issues.map(({ path }) => path)).toEqual(["grants"]);
      expect(issues[0]?.message).toContain(`${environment} refuses it`);
      expect(issues[0]?.message).toContain("the role grants");
      expect(issues[0]?.message).toContain("config.iam.iam_stores.grants");
    },
  );

  it.each(["preview", "staging", "production"])(
    "boots %s with the grants in postgres",
    (environment) => {
      const config = buildConfig(IamStoresConfig, {
        env: { STACKRA_ENVIRONMENT: environment },
        values: { grants: "postgres" },
      });
      expect([config.environment, config.grants]).toEqual([environment, "postgres"]);
    },
  );

  it.each(["dev", "test"])("keeps the memory store in %s", (environment) => {
    const config = buildConfig(IamStoresConfig, { env: { STACKRA_ENVIRONMENT: environment } });
    expect(config.grants).toBe("memory");
  });

  it("refuses an unknown environment instead of running it as dev", () => {
    expect(() => buildConfig(IamStoresConfig, { env: { STACKRA_ENVIRONMENT: "prod" } })).toThrow(
      /environment: is not a Stackra environment.*\(STACKRA_ENVIRONMENT\)/,
    );
  });

  it("judges the environment on the one closed list of @stackra/config (STA-2844)", () => {
    expectTypeOf<IamStoresOptions["environment"]>().toEqualTypeOf<StackraEnvironment>();
    expect(IAM_STORES_CONFIG_SCHEMA.shape.environment.unwrap().options).toEqual(
      Enum.values(StackraEnvironment),
    );
  });

  it("never takes the environment from a value, so runway cannot make production read as dev", () => {
    expect(() =>
      buildConfig(IamStoresConfig, {
        env: { STACKRA_ENVIRONMENT: "production" },
        values: { environment: "dev", grants: "postgres" },
      }),
    ).toThrow(/environment: is safety-critical: it is read from STACKRA_ENVIRONMENT/);
  });
});

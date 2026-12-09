/**
 * Stackra file contract:
 * Purpose: unit tests of `SettingsConfig`: keyed `settings`, its defaults equal to `SettingsConfigOptions`'
 *          initializers, `store`, `revisions` (STA-3883) and `floors` default to `memory`, take a named driver and
 *          nothing else, and the boot refusal of a `memory` value store or revision store outside `dev` and `test`
 *          (ADR 0541 decision 5, STA-3886): each field on its own, naming the field to set, judged on the one
 *          environment reader's closed list, from the runtime only; `floors` is never refused.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 26);
 *                     ADR 0541 (decisions 1 and 5); ADR 0296 (amendment 2026-11-26); STA-2844; STA-3886.
 */
import { buildConfig, ConfigInvalidError, configKey, StackraEnvironment } from "@stackra/config";
import { Enum } from "@stackra/contracts";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";

import { SettingsConfig } from "#config/settings.config";
import { SETTINGS_CONFIG_SCHEMA } from "#core/constants/settings-config-schema.constant";
import { SettingsConfigOptions } from "#core/schemas/settings-config-options.schema";

/** The two stores a deployed environment may not keep in memory, in the order the refusal names them. */
const STORES = ["store", "revisions"] as const;

/** Both stores on `postgres`, as runway sets a deployed environment. */
const ALL_POSTGRES = { store: "postgres", revisions: "postgres" } as const;

/** The issues `build` fails with, or none. */
function issuesOf(build: () => unknown): ConfigInvalidError["issues"] {
  try {
    build();
  } catch (error) {
    return (error as ConfigInvalidError).issues;
  }
  return [];
}

describe("SettingsConfig", () => {
  it("is keyed settings with defaults equal to the initializers", () => {
    expect(configKey(SettingsConfig, "settings")).toBe("settings");
    expect(schemaOf(SettingsConfigOptions)).toBe(SETTINGS_CONFIG_SCHEMA);
    expect({ ...new SettingsConfigOptions() }).toEqual(SETTINGS_CONFIG_SCHEMA.parse({}));
  });

  it("picks the SettingValueStore driver: memory by default, postgres by config, nothing else", () => {
    expect(buildConfig(SettingsConfig).store).toBe("memory");
    expect(buildConfig(SettingsConfig, { values: { store: "postgres" } }).store).toBe("postgres");
    expect(SETTINGS_CONFIG_SCHEMA.safeParse({ store: "redis" }).success).toBe(false);
  });

  it("picks the SettingRevisionStore driver: memory by default, postgres by config, nothing else (STA-3883)", () => {
    expect(buildConfig(SettingsConfig).revisions).toBe("memory");
    expect(buildConfig(SettingsConfig, { values: { revisions: "postgres" } }).revisions).toBe(
      "postgres",
    );
    expect(SETTINGS_CONFIG_SCHEMA.safeParse({ revisions: "redis" }).success).toBe(false);
  });

  it("picks the SettingFloorSource driver: memory by default, the named driver by config, nothing else", () => {
    expect(buildConfig(SettingsConfig).floors).toBe("memory");
    expect(
      buildConfig(SettingsConfig, { values: { floors: "registered_floor_guard" } }).floors,
    ).toBe("registered_floor_guard");
    expect(buildConfig(SettingsConfig, { values: { floors: "market_pack" } }).floors).toBe(
      "market_pack",
    );
    expect(SETTINGS_CONFIG_SCHEMA.safeParse({ floors: "file" }).success).toBe(false);
  });

  it("defaults to the memory stores in dev with the environment read from STACKRA_ENVIRONMENT", () => {
    expect(SETTINGS_CONFIG_SCHEMA.parse({})).toEqual({
      store: "memory",
      revisions: "memory",
      floors: "memory",
      environment: "dev",
    });
    expect(buildConfig(SettingsConfig).environment).toBe("dev");
    expect(buildConfig(SettingsConfig, { env: { STACKRA_ENVIRONMENT: "test" } }).environment).toBe(
      "test",
    );
  });

  it.each(["preview", "staging", "production"])(
    "refuses the memory value store and revision store at boot in %s, naming each field",
    (environment) => {
      const build = () =>
        buildConfig(SettingsConfig, { env: { STACKRA_ENVIRONMENT: environment } });
      expect(build).toThrow(ConfigInvalidError);
      const issues = issuesOf(build);
      expect(issues.map(({ path }) => path)).toEqual([...STORES]);
      expect(issues[0]?.message).toContain(`${environment} refuses it`);
      expect(issues[0]?.message).toContain("select postgres (runway config.settings.store)");
      expect(issues[0]?.message).toContain("the stored setting values");
      expect(issues[1]?.message).toContain("select postgres (runway config.settings.revisions)");
      expect(issues[1]?.message).toContain("the setting revisions");
    },
  );

  it.each(STORES)("refuses a deployed environment that keeps only %s in memory", (field) => {
    const build = () =>
      buildConfig(SettingsConfig, {
        env: { STACKRA_ENVIRONMENT: "production" },
        values: { ...ALL_POSTGRES, [field]: "memory" },
      });
    expect(build).toThrow(ConfigInvalidError);
    expect(issuesOf(build).map(({ path }) => path)).toEqual([field]);
  });

  it.each(["preview", "staging", "production"])(
    "boots %s with both stores in postgres, and floors need not move",
    (environment) => {
      const config = buildConfig(SettingsConfig, {
        env: { STACKRA_ENVIRONMENT: environment },
        values: ALL_POSTGRES,
      });
      expect(config.environment).toBe(environment);
      expect([config.store, config.revisions]).toEqual(["postgres", "postgres"]);
      expect(config.floors).toBe("memory");
    },
  );

  it("takes market_pack floors in a deployed Workers environment: floors are never refused", () => {
    const config = buildConfig(SettingsConfig, {
      env: { STACKRA_ENVIRONMENT: "production" },
      values: { ...ALL_POSTGRES, floors: "market_pack" },
    });
    expect(config.floors).toBe("market_pack");
  });

  it.each(["dev", "test"])("keeps the memory stores in %s", (environment) => {
    const config = buildConfig(SettingsConfig, { env: { STACKRA_ENVIRONMENT: environment } });
    expect([config.store, config.revisions]).toEqual(["memory", "memory"]);
  });

  it("refuses an unknown environment instead of running it as dev", () => {
    expect(() => buildConfig(SettingsConfig, { env: { STACKRA_ENVIRONMENT: "prod" } })).toThrow(
      /environment: is not a Stackra environment.*\(STACKRA_ENVIRONMENT\)/,
    );
  });

  it("judges the environment on the one closed list of @stackra/config (STA-2844)", () => {
    expectTypeOf<SettingsConfigOptions["environment"]>().toEqualTypeOf<StackraEnvironment>();
    expect(SETTINGS_CONFIG_SCHEMA.shape.environment.unwrap().options).toEqual(
      Enum.values(StackraEnvironment),
    );
  });

  it("never takes the environment from a value, so runway cannot make production read as dev", () => {
    expect(() =>
      buildConfig(SettingsConfig, {
        env: { STACKRA_ENVIRONMENT: "production" },
        values: { environment: "dev", ...ALL_POSTGRES },
      }),
    ).toThrow(/environment: is safety-critical: it is read from STACKRA_ENVIRONMENT/);
  });
});

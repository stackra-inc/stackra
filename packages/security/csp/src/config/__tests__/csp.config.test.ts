/**
 * Stackra file contract:
 * Purpose: unit and type tests of `CspConfig`: the defaults (no additions, enforcing), the derived key `csp`, a host
 *          override in the template's shape (`override` members under the `BaseCspConfig` alias) builds and
 *          validates, a source that would loosen the policy fails the boot with `ConfigInvalidError`, and a deployed
 *          environment (preview, staging, production) refuses report-only mode and an HSTS max-age under one year,
 *          naming the field and the value to set, unless a dated waiver holds: dev and test keep both, a waiver
 *          holds through its last day and an expired one waives nothing (STA-3920).
 * Boundary: test only; builds through @stackra/config's `buildConfig`, as `createApp` does.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decisions 19
 *                     and 20); ADR 0334 (rule 12, note of 2026-12-09); STA-2844; STA-3920.
 */
import { buildConfig, Config, ConfigInvalidError, configKey } from "@stackra/config";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import { CspConfig } from "#config/csp.config";

/** The package class under the alias a host imports it by. */
const BaseCspConfig = CspConfig;

/** The template web app's override. */
class HostCspConfig extends BaseCspConfig {
  override extraConnectSrc: string[] = [
    "https://eu.i.posthog.com",
    "https://challenges.cloudflare.com",
  ];

  override extraFrameSrc: string[] = ["https://challenges.cloudflare.com"];

  override reportOnly = true;
}

/** One year, the least a deployed environment accepts as an HSTS max-age. */
const YEAR = 31_536_000;

/** The UTC calendar day `offset` days from today (`-1` is yesterday), as a waiver's `until` is written. */
const day = (offset: number): string =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

/** The issues a build fails with, or none. */
const issuesOf = (build: () => unknown): ConfigInvalidError["issues"] => {
  try {
    build();
  } catch (error) {
    if (error instanceof ConfigInvalidError) return error.issues;
    throw error;
  }
  return [];
};

/** A build in `environment` with the given values. */
const build =
  (environment: string, values: Record<string, unknown> = {}) =>
  () =>
    buildConfig(CspConfig, { env: { STACKRA_ENVIRONMENT: environment }, values });

describe("CspConfig", () => {
  it("holds no additions and enforces by default", () => {
    const config = buildConfig(CspConfig);
    expect(config).toBeInstanceOf(Config);
    expect(Object.isFrozen(config)).toBe(true);
    expect({ ...config }).toEqual({
      extraConnectSrc: [],
      extraFrameSrc: [],
      extraImgSrc: [],
      reportOnly: false,
      hstsMaxAgeSeconds: 63_072_000,
      hstsIncludeSubDomains: true,
      hstsPreload: false,
      referrerPolicy: "strict-origin-when-cross-origin",
      crossOriginResourcePolicy: "same-site",
      reportEndpoint: "",
      permissionsAllow: {},
      frameAncestors: {},
      thirdPartyScripts: {},
      environment: "dev",
    });
  });

  it("types its fields on the class", () => {
    const config = new CspConfig();
    expectTypeOf(config.extraConnectSrc).toEqualTypeOf<string[]>();
    expectTypeOf(config.extraFrameSrc).toEqualTypeOf<string[]>();
    expectTypeOf(config.extraImgSrc).toEqualTypeOf<string[]>();
    expectTypeOf(config.reportOnly).toEqualTypeOf<boolean>();
    expectTypeOf(config.hstsMaxAgeSeconds).toEqualTypeOf<number>();
  });

  it("derives the key csp, for the base and for a host override", () => {
    expect(configKey(CspConfig, "csp")).toBe("csp");
    expect(configKey(HostCspConfig, "csp")).toBe("csp");
  });

  it("builds a host override on top of the defaults", () => {
    const config = buildConfig(HostCspConfig);
    expect(config).toBeInstanceOf(CspConfig);
    expect(config.extraConnectSrc).toEqual([
      "https://eu.i.posthog.com",
      "https://challenges.cloudflare.com",
    ]);
    expect(config.extraFrameSrc).toEqual(["https://challenges.cloudflare.com"]);
    expect(config.extraImgSrc).toEqual([]);
    expect(config.reportOnly).toBe(true);
  });

  it.each([
    ["'unsafe-inline'"],
    ["*"],
    ["https://a.example; script-src *"],
    ["a b"],
    ["a,b"],
    [""],
  ])("refuses the loosening source %j at boot", (source) => {
    expect(() => buildConfig(CspConfig, { values: { extraConnectSrc: [source] } })).toThrow(
      ConfigInvalidError,
    );
  });

  describe("in a deployed environment (STA-3920)", () => {
    it("reads the running environment from STACKRA_ENVIRONMENT, dev when unset", () => {
      expect(buildConfig(CspConfig).environment).toBe("dev");
      expect(buildConfig(CspConfig, { env: { STACKRA_ENVIRONMENT: "test" } }).environment).toBe(
        "test",
      );
    });

    it.each(["preview", "staging", "production"])(
      "builds the defaults in %s: enforcing, two years of HSTS",
      (environment) => {
        const config = build(environment)();
        expect(config.reportOnly).toBe(false);
        expect(config.hstsMaxAgeSeconds).toBe(63_072_000);
        expect(build(environment, { hstsMaxAgeSeconds: YEAR })().hstsMaxAgeSeconds).toBe(YEAR);
      },
    );

    it.each(["dev", "test"])("keeps report-only mode and a short max-age in %s", (environment) => {
      const config = build(environment, { reportOnly: true, hstsMaxAgeSeconds: 0 })();
      expect(config.reportOnly).toBe(true);
      expect(config.hstsMaxAgeSeconds).toBe(0);
    });

    it.each(["preview", "staging", "production"])(
      "refuses report-only mode in %s, naming the field and the value to set",
      (environment) => {
        const run = build(environment, { reportOnly: true });
        expect(run).toThrow(ConfigInvalidError);
        const issues = issuesOf(run);
        expect(issues).toHaveLength(1);
        expect(issues[0]?.path).toBe("reportOnly");
        expect(issues[0]?.message).toContain(`${environment} refuses it`);
        expect(issues[0]?.message).toContain("set reportOnly to false");
        expect(issues[0]?.message).toContain("config.csp.reportOnly");
        expect(issues[0]?.message).toContain("waiver: { reason, until }");
      },
    );

    it.each(["preview", "staging", "production"])(
      "refuses an HSTS max-age under one year in %s, naming the field and the value to set",
      (environment) => {
        for (const seconds of [0, 600, YEAR - 1]) {
          const issues = issuesOf(build(environment, { hstsMaxAgeSeconds: seconds }));
          expect(issues).toHaveLength(1);
          expect(issues[0]?.path).toBe("hstsMaxAgeSeconds");
          expect(issues[0]?.message).toContain(`${environment} refuses it`);
          expect(issues[0]?.message).toContain(`set hstsMaxAgeSeconds to ${YEAR} or more`);
          expect(issues[0]?.message).toContain("config.csp.hstsMaxAgeSeconds");
        }
      },
    );

    it("names both fields when both are weak", () => {
      const issues = issuesOf(build("production", { reportOnly: true, hstsMaxAgeSeconds: 0 }));
      expect(issues.map(({ path }) => path)).toEqual(["reportOnly", "hstsMaxAgeSeconds"]);
    });

    it("refuses a host override's report-only mode the same way", () => {
      expect(() =>
        buildConfig(HostCspConfig, { env: { STACKRA_ENVIRONMENT: "production" } }),
      ).toThrow(/reportOnly: a report-only policy enforces nothing/);
      expect(buildConfig(HostCspConfig, { env: { STACKRA_ENVIRONMENT: "dev" } }).reportOnly).toBe(
        true,
      );
    });

    it.each([
      ["a day ahead", 1],
      ["the last day, today", 0],
      ["a year ahead", 365],
    ])("honours a waiver that runs to %s, for both settings", (_label, offset) => {
      const until = day(offset);
      const config = build("production", {
        reportOnly: true,
        hstsMaxAgeSeconds: 0,
        waiver: { reason: "enforcing after a week of clean reports", until },
      })();
      expect(config.reportOnly).toBe(true);
      expect(config.hstsMaxAgeSeconds).toBe(0);
      expect(config.waiver).toEqual({ reason: "enforcing after a week of clean reports", until });
    });

    it("refuses an expired waiver, and names the day it ran out and how to renew it", () => {
      const issues = issuesOf(
        build("staging", {
          reportOnly: true,
          hstsMaxAgeSeconds: 600,
          waiver: { reason: "report-only rollout", until: day(-1) },
        }),
      );
      expect(issues.map(({ path }) => path)).toEqual(["reportOnly", "hstsMaxAgeSeconds"]);
      for (const { message } of issues) {
        expect(message).toContain(`the waiver ran out on ${day(-1)}`);
        expect(message).toContain("renew it with a new `until` date");
      }
    });

    it("ignores a waiver in dev and test, and needs none there", () => {
      const waiver = { reason: "rollout", until: "2020-01-01" };
      expect(build("dev", { reportOnly: true, waiver })().reportOnly).toBe(true);
      expect(build("test", { hstsMaxAgeSeconds: 0, waiver })().hstsMaxAgeSeconds).toBe(0);
    });

    it("takes a stale waiver on a compliant policy, since nothing is weakened", () => {
      const waiver = { reason: "rollout", until: "2020-01-01" };
      expect(build("production", { waiver })().reportOnly).toBe(false);
    });

    it.each([
      ["a blank reason", { reason: "  ", until: "2026-12-31" }],
      ["no reason", { until: "2026-12-31" }],
      ["a date with a time", { reason: "rollout", until: "2026-12-31T00:00:00Z" }],
      ["a day that does not exist", { reason: "rollout", until: "2026-02-31" }],
      ["a loose date", { reason: "rollout", until: "31/12/2026" }],
    ])("refuses a waiver with %s, in every environment", (_label, waiver) => {
      for (const environment of ["dev", "production"])
        expect(build(environment, { waiver })).toThrow(ConfigInvalidError);
    });

    it("refuses an unknown environment instead of running it as dev", () => {
      expect(() => buildConfig(CspConfig, { env: { STACKRA_ENVIRONMENT: "prod" } })).toThrow(
        ConfigInvalidError,
      );
    });

    it("never takes the environment from a value, so runway cannot make production read as dev", () => {
      expect(() =>
        buildConfig(CspConfig, {
          env: { STACKRA_ENVIRONMENT: "production" },
          values: { environment: "dev", reportOnly: true },
        }),
      ).toThrow(/environment: is safety-critical: it is read from STACKRA_ENVIRONMENT/);
    });
  });
});

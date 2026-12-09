/**
 * Stackra file contract:
 * Purpose: unit tests of `CorsConfig`: keyed `app.cors`, built with its defaults (no origin, the usual methods, the
 *          CSRF and scope headers allowed, `stackra-scope` exposed, credentials on, 600-second preflight cache),
 *          origins
 *          from `STACKRA_CORS_ALLOWED_ORIGINS`,
 *          a host override, and refusing an origin with a path or a max-age out of range; the shipped schema's
 *          defaults equal `CorsOptions`' initializers; a deployed environment (preview, staging, production) refuses
 *          an `http:` or loopback origin, naming the field and what to set, while dev and test keep them, and the
 *          environment comes from `STACKRA_ENVIRONMENT` only (STA-3919).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 19, 20 and 26); ADR 0237 (note of
 *                     2026-12-09); ADR 0437; STA-2844; STA-3919.
 */
import { buildConfig, ConfigInvalidError, configKey } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { CorsConfig as BaseCorsConfig } from "#config/cors.config";
import { CORS_CONFIG_SCHEMA } from "#core/constants/cors-config-schema.constant";
import { CorsOptions } from "#core/schemas/cors-options.schema";

/** A host's override: one app origin, a one-hour preflight cache. */
class CorsConfig extends BaseCorsConfig {
  override allowedOrigins = ["https://app.acme.example"];

  override maxAgeSeconds = 3600;
}

/** The issues `build` fails with, or none. */
const issuesOf = (build: () => unknown): ConfigInvalidError["issues"] => {
  try {
    build();
  } catch (error) {
    if (error instanceof ConfigInvalidError) return error.issues;
    throw error;
  }
  return [];
};

/** A build with the running environment and the listed origins. */
const build = (environment: string, origins: string[]) => () =>
  buildConfig(BaseCorsConfig, {
    env: {
      STACKRA_ENVIRONMENT: environment,
      STACKRA_CORS_ALLOWED_ORIGINS: JSON.stringify(origins),
    },
  });

describe("CorsConfig", () => {
  it("is keyed app.cors", () => {
    expect(configKey(BaseCorsConfig, "app")).toBe("app.cors");
  });

  it("builds with its defaults", () => {
    const config = buildConfig(BaseCorsConfig);
    expect(config.allowedOrigins).toEqual([]);
    expect(config.allowedMethods).toEqual(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]);
    expect(config.allowedHeaders).toEqual([
      "content-type",
      "authorization",
      "x-stackra-csrf",
      "x-scope-path",
    ]);
    expect(config.exposedHeaders).toEqual(["stackra-scope"]);
    expect(config.allowCredentials).toBe(true);
    expect(config.maxAgeSeconds).toBe(600);
    expect(config.environment).toBe("dev");
  });

  it("reads the origins from the environment as a JSON array", () => {
    const config = buildConfig(BaseCorsConfig, {
      env: {
        STACKRA_CORS_ALLOWED_ORIGINS: '["https://app.acme.example","https://pos.acme.example"]',
      },
    });
    expect(config.allowedOrigins).toEqual(["https://app.acme.example", "https://pos.acme.example"]);
  });

  it("takes a host's override", () => {
    const config = buildConfig(CorsConfig);
    expect(config.allowedOrigins).toEqual(["https://app.acme.example"]);
    expect(config.maxAgeSeconds).toBe(3600);
  });

  it("refuses an origin with a path", () => {
    class BadCorsConfig extends BaseCorsConfig {
      override allowedOrigins = ["https://app.acme.example/x"];
    }
    expect(() => buildConfig(BadCorsConfig)).toThrow(ConfigInvalidError);
  });

  it("refuses a max-age above a day", () => {
    class BadCorsConfig extends BaseCorsConfig {
      override maxAgeSeconds = 86_401;
    }
    expect(() => buildConfig(BadCorsConfig)).toThrow(ConfigInvalidError);
  });

  it("ships schema defaults equal to the shape's initializers", () => {
    expect(CORS_CONFIG_SCHEMA.parse({})).toEqual({ ...new CorsOptions() });
  });

  describe("in a deployed environment (STA-3919)", () => {
    it.each(["dev", "test"])("keeps an http and a loopback origin in %s", (environment) => {
      const config = build(environment, [
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://[::1]:3000",
        "http://app.acme.example",
      ])();
      expect(config.allowedOrigins).toHaveLength(4);
      expect(config.environment).toBe(environment);
    });

    it("reads dev when STACKRA_ENVIRONMENT is unset, so a local origin builds", () => {
      const config = buildConfig(BaseCorsConfig, {
        env: { STACKRA_CORS_ALLOWED_ORIGINS: '["http://localhost:5173"]' },
      });
      expect(config.allowedOrigins).toEqual(["http://localhost:5173"]);
    });

    it.each(["preview", "staging", "production"])(
      "refuses an http origin in %s, naming the field and the value to set",
      (environment) => {
        const run = build(environment, ["https://app.acme.example", "http://app.acme.example"]);
        expect(run).toThrow(ConfigInvalidError);
        const issues = issuesOf(run);
        expect(issues).toHaveLength(1);
        expect(issues[0]?.path).toBe("allowedOrigins.1");
        expect(issues[0]?.message).toContain("origin 2 of allowedOrigins is plain http");
        expect(issues[0]?.message).toContain(`${environment} refuses it`);
        expect(issues[0]?.message).toContain("config.app.cors.allowedOrigins");
        expect(issues[0]?.message).toContain("https origin");
      },
    );

    it.each([
      "https://localhost",
      "https://localhost:5173",
      "https://app.localhost",
      "https://127.0.0.1",
      "https://127.8.9.10:8443",
      "https://[::1]",
      "https://[::1]:8443",
    ])("refuses the loopback origin %s even over https", (origin) => {
      const issues = issuesOf(build("production", [origin]));
      expect(issues).toHaveLength(1);
      expect(issues[0]?.path).toBe("allowedOrigins.0");
      expect(issues[0]?.message).toContain("is a loopback host");
    });

    it("names both problems of an http loopback origin, and every refused origin", () => {
      const issues = issuesOf(
        build("staging", ["http://localhost:5173", "https://app.acme.example", "http://127.0.0.1"]),
      );
      expect(issues.map(({ path }) => path)).toEqual(["allowedOrigins.0", "allowedOrigins.2"]);
      expect(issues[0]?.message).toContain("is plain http and is a loopback host");
    });

    it("takes an https origin of a real host, and an empty list, in every environment", () => {
      for (const environment of ["dev", "test", "preview", "staging", "production"]) {
        expect(build(environment, ["https://app.acme.example:8443"])().allowedOrigins).toEqual([
          "https://app.acme.example:8443",
        ]);
        expect(build(environment, [])().allowedOrigins).toEqual([]);
      }
    });

    it("refuses a host override's http origin the same way", () => {
      class LocalCorsConfig extends BaseCorsConfig {
        override allowedOrigins = ["http://localhost:5173"];
      }
      expect(() =>
        buildConfig(LocalCorsConfig, { env: { STACKRA_ENVIRONMENT: "production" } }),
      ).toThrow(ConfigInvalidError);
      expect(
        buildConfig(LocalCorsConfig, { env: { STACKRA_ENVIRONMENT: "dev" } }).environment,
      ).toBe("dev");
    });

    it("refuses an unknown environment instead of running it as dev", () => {
      expect(() => buildConfig(BaseCorsConfig, { env: { STACKRA_ENVIRONMENT: "prod" } })).toThrow(
        ConfigInvalidError,
      );
    });

    it("never takes the environment from a value, so runway cannot make production read as dev", () => {
      expect(() =>
        buildConfig(BaseCorsConfig, {
          env: { STACKRA_ENVIRONMENT: "production" },
          values: { environment: "dev", allowedOrigins: ["http://localhost:5173"] },
        }),
      ).toThrow(/environment: is safety-critical: it is read from STACKRA_ENVIRONMENT/);
    });
  });
});

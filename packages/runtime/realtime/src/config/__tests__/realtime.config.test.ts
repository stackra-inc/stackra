/**
 * Stackra file contract:
 * Purpose: unit tests of `RealtimeConfig`: a configuration over `RealtimeOptions` keyed `realtime`, built with its
 *          dev-safe defaults, the template's mobile and commerce overrides, a runway values layer, refused values,
 *          and the generated host schemas' `Base$.safeExtend(...)` form over `RealtimeConfig$`. The mobile override was
 *          `maxBackoffSeconds = 60` before stackra-223 and is now `maxBackoff = Duration.seconds(60)`.
 * Boundary: test only; the overrides restate the template's `apps/mobile/src/config/realtime.config.ts` and
 *           `services/commerce/src/config/realtime.config.ts`, and the extends restate their generated schemas.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0294 (decisions 19, 20 and 26); ADR 0225.
 */
import { buildConfig, Config, ConfigInvalidError, configKey } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Duration, Realm } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { duration } from "@stackra/validation";

import { RealtimeConfig } from "#config/realtime.config";
import { REALTIME_CONFIG_SCHEMA } from "#core/constants/realtime-config-schema.constant";

const BaseRealtimeConfig = RealtimeConfig;

/** The template's mobile override. */
class MobileRealtimeConfig extends BaseRealtimeConfig {
  override reconnectOnForeground = true;

  override backgroundGraceSeconds = 30;

  override maxBackoff = Duration.seconds(60);
}

/** The template's commerce override. */
class CommerceRealtimeConfig extends BaseRealtimeConfig {
  override channelRealms: Realm[] = [Realm.Staff];

  override subscribeTokenTtl = Duration.minutes(5);
}

describe("RealtimeConfig", () => {
  it("is a configuration keyed realtime, an override inheriting the key", () => {
    expect(new RealtimeConfig()).toBeInstanceOf(Config);
    expect(configKey(RealtimeConfig, "realtime")).toBe("realtime");
    expect(configKey(MobileRealtimeConfig, "realtime")).toBe("realtime");
  });

  it("builds with the dev-safe defaults", () => {
    const config = buildConfig(RealtimeConfig);
    const { fanoutValkeyUrl, localRelayKey, tokenKey, ...defaults } = REALTIME_CONFIG_SCHEMA.parse(
      {},
    );
    expect({ ...config }).toEqual(defaults);
    expect(config.fanoutValkeyUrl).toBe(fanoutValkeyUrl);
    expect(config.localRelayKey).toBe(localRelayKey);
    expect(config.tokenKey).toBe(tokenKey);
    expect(config.driver).toBe("memory");
    expect(config.tokenSeal).toBe("process");
    expect(config.origin).toBe("");
    expect(config.channelRealms).toEqual(["platform", "tenant", "customer"]);
    expect(config.reconnectOnForeground).toBe(false);
  });

  it("applies the mobile and commerce overrides", () => {
    const mobile = buildConfig(MobileRealtimeConfig);
    expect(mobile.reconnectOnForeground).toBe(true);
    expect(mobile.backgroundGraceSeconds).toBe(30);
    expect(mobile.maxBackoff).toBe(Duration.seconds(60));
    const commerce = buildConfig(CommerceRealtimeConfig);
    expect(commerce.channelRealms).toEqual(["tenant"]);
    expect(commerce.subscribeTokenTtl).toBe("PT5M");
  });

  it("reads the hmac token seal's key from the REALTIME_TOKEN_KEY secret", () => {
    const config = buildConfig(RealtimeConfig, {
      values: { driver: "durable_object", tokenSeal: "hmac" },
      secrets: new (class extends SecretStore {
        get(name: string): string | undefined {
          return name === "REALTIME_TOKEN_KEY" ? "k".repeat(32) : undefined;
        }
      })(),
    });
    expect(config.driver).toBe("durable_object");
    expect(config.tokenSeal).toBe("hmac");
    expect(config.tokenKey).toBe("k".repeat(32));
  });

  it("takes a runway values layer and an env-fed origin", () => {
    const config = buildConfig(CommerceRealtimeConfig, {
      values: { driver: "sse", origin: "https://api.acme.example" },
    });
    expect(config.driver).toBe("sse");
    expect(config.origin).toBe("https://api.acme.example");
    expect(config.channelRealms).toEqual(["tenant"]);
  });

  it("refuses an origin with a path, an unknown driver and a token shorter than ten seconds", () => {
    expect(() =>
      buildConfig(RealtimeConfig, { values: { origin: "https://api.acme.example/rt" } }),
    ).toThrow(ConfigInvalidError);
    expect(() => buildConfig(RealtimeConfig, { values: { driver: "redis" as "memory" } })).toThrow(
      ConfigInvalidError,
    );
    expect(() =>
      buildConfig(RealtimeConfig, { values: { subscribeTokenTtl: Duration.seconds(5) } }),
    ).toThrow(ConfigInvalidError);
  });

  it("is extended by the hosts' generated schemas", () => {
    const { shape } = REALTIME_CONFIG_SCHEMA;
    const Mobile$ = REALTIME_CONFIG_SCHEMA.safeExtend({
      reconnectOnForeground: shape.reconnectOnForeground.unwrap().default(true),
      backgroundGraceSeconds: shape.backgroundGraceSeconds.unwrap().default(30),
      maxBackoff: shape.maxBackoff.unwrap().default(Duration.seconds(60)),
    });
    const {
      fanoutValkeyUrl: _mobileSecret,
      localRelayKey: _mobileKey,
      tokenKey: _mobileTokenKey,
      ...mobile
    } = Mobile$.parse({});
    expect(mobile).toEqual({ ...buildConfig(MobileRealtimeConfig) });
    const Commerce$ = REALTIME_CONFIG_SCHEMA.safeExtend({
      channelRealms: shape.channelRealms.unwrap().default(() => ["tenant" as const]),
      subscribeTokenTtl: shape.subscribeTokenTtl.unwrap().default(duration("5m")),
    });
    const {
      fanoutValkeyUrl: _commerceSecret,
      localRelayKey: _commerceKey,
      tokenKey: _commerceTokenKey,
      ...commerce
    } = Commerce$.parse({});
    expect(commerce).toEqual({ ...buildConfig(CommerceRealtimeConfig) });
  });
});

/** The paths `buildConfig` refuses in `environment` with `values`, or none when it builds. */
function refusedIn(environment: string, values: object = {}): string[] {
  try {
    buildConfig(RealtimeConfig, { env: { STACKRA_ENVIRONMENT: environment }, values });
    return [];
  } catch (error) {
    if (!(error instanceof ConfigInvalidError)) throw error;
    return error.issues.map((issue) => issue.path);
  }
}

describe("RealtimeConfig outside dev and test (ADR 0541 amendment of 2026-12-09, STA-3944)", () => {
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
      refusedIn("production", { driver: "sse" }).filter((path) => ["driver"].includes(path)),
    ).toEqual([]);
  });
});

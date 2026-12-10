/**
 * Stackra file contract:
 * Purpose: unit tests of `AccessLogConfig`: a configuration keyed `access_log` that builds with the shipped defaults,
 *          reads the sink from `STACKRA_ACCESS_LOG_SINK`, takes a host override, and refuses an unknown sink or a
 *          retention under 90 days or an audit retention under a year, fills the export token and the chain key from
 *          their secrets, and refuses an empty chain key in a deployed environment (STA-3977).
 * Boundary: test only; pure configuration building, no container.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0146 as amended; ADR 0294 (decision 19); ADR 0212 (decision 6); STA-1579;
 *                     STA-3977.
 */
import { buildConfig, Config, ConfigInvalidError, configKey } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import type { DriverName } from "@stackra/container";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import { AccessLogConfig } from "#config/access-log.config";
import type { AccessLogSink } from "#contracts/ports/access-log-sink.port";
import { ACCESS_LOG_CONFIG_SCHEMA } from "#core/constants/access-log-config-schema.constant";

/** A host override, under the plain name with the package class aliased. */
const BaseAccessLogConfig = AccessLogConfig;

class HostAccessLogConfig extends BaseAccessLogConfig {
  override retentionDays = 730;
}

describe("AccessLogConfig", () => {
  it("is a configuration keyed access_log, an override inheriting the key", () => {
    expect(new AccessLogConfig()).toBeInstanceOf(Config);
    expect(configKey(AccessLogConfig, "access_log")).toBe("access_log");
    expect(configKey(HostAccessLogConfig, "access_log")).toBe("access_log");
  });

  it("types its fields on the class and builds with the defaults", () => {
    const config = buildConfig(AccessLogConfig);
    expectTypeOf(config.sink).toEqualTypeOf<DriverName<AccessLogSink>>();
    expectTypeOf(config.retentionDays).toEqualTypeOf<number>();
    // The export token is a secret: a hidden getter, empty until the secret store fills it, so a spread omits it.
    expect(Object.keys(config)).not.toContain("exportToken");
    expect(config.exportToken).toBe("");
    expect({ ...config, exportToken: "", chainKey: "", previousChainKeys: "" }).toEqual(
      ACCESS_LOG_CONFIG_SCHEMA.parse({}),
    );
    expect(config.sink).toBe("postgres");
    expect(config.retentionDays).toBe(400);
    expect(config.auditRetentionDays).toBe(2555);
    expect(config.environment).toBe("dev");
  });

  it("reads the sink from the environment and takes a host override", () => {
    expect(buildConfig(AccessLogConfig, { env: { STACKRA_ACCESS_LOG_SINK: "memory" } }).sink).toBe(
      "memory",
    );
    expect(buildConfig(HostAccessLogConfig).retentionDays).toBe(730);
  });

  it("fills the export token from its secret (STA-1579)", () => {
    const secrets = new (class extends SecretStore {
      get(name: string): string | undefined {
        return name === "ACCESS_LOG_EXPORT_TOKEN" ? "tok_1" : undefined;
      }
    })();
    expect(buildConfig(AccessLogConfig, { secrets }).exportToken).toBe("tok_1");
  });

  it("refuses an audit retention under one year (STA-3977 F6)", () => {
    expect(() => buildConfig(AccessLogConfig, { values: { auditRetentionDays: 364 } })).toThrow(
      ConfigInvalidError,
    );
    expect(
      buildConfig(AccessLogConfig, { values: { auditRetentionDays: 3650 } }).auditRetentionDays,
    ).toBe(3650);
  });

  it("refuses an empty chain key in a deployed environment, and takes one from its secret (STA-3977 F1)", () => {
    const key = "k".repeat(43);
    const secrets = new (class extends SecretStore {
      get(name: string): string | undefined {
        return name === "STACKRA_AUDIT_CHAIN_KEY" ? key : undefined;
      }
    })();
    expect(() =>
      buildConfig(AccessLogConfig, { env: { STACKRA_ENVIRONMENT: "production" } }),
    ).toThrow(/STACKRA_AUDIT_CHAIN_KEY/);
    const deployed = buildConfig(AccessLogConfig, {
      env: { STACKRA_ENVIRONMENT: "production" },
      secrets,
    });
    expect(deployed.chainKey).toBe(key);
    expect(deployed.environment).toBe("production");
    // dev and test keep plain SHA-256 links with no key
    expect(buildConfig(AccessLogConfig, { env: { STACKRA_ENVIRONMENT: "test" } }).chainKey).toBe(
      "",
    );
  });

  it("refuses a sink no one ships and a retention under 90 days", () => {
    expect(() =>
      buildConfig(AccessLogConfig, {
        values: { sink: "siem" as DriverName<AccessLogSink> },
      }),
    ).toThrow(ConfigInvalidError);
    expect(() => buildConfig(AccessLogConfig, { values: { retentionDays: 30 } })).toThrow(
      ConfigInvalidError,
    );
  });
});

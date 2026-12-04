/**
 * Stackra file contract:
 * Purpose: unit tests of `OtlpConfig`, `OtlpOptions` and `OTLP_CONFIG_SCHEMA`: keyed `logger.otlp`, built with the
 *          shipped defaults, registered with its schema, and refusing a non-URL endpoint, a bad secret name, a zero
 *          batch, a sample ratio above 1 or a sub-second metric interval; and the collector's order: runway's
 *          `endpoint` wins over `OTEL_EXPORTER_OTLP_ENDPOINT`, the variable is used when runway sets none, and with
 *          neither nothing is sent.
 * Boundary: test only; `fetch` is stubbed, so nothing leaves the process. The environment is a plain record handed to
 *           `buildConfig`, never the process's own.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0294 (decisions 19, 20 and 26); the loop 1 amendment of 2026-12-04
 *                     (A8, question 3).
 */
import { buildConfig, Config, ConfigInvalidError, configKey } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";
import { vi } from "vitest";

import { OtlpConfig } from "#config/otlp.config";
import { OTLP_CONFIG_SCHEMA } from "#core/constants/otlp-config-schema.constant";
import { OtlpTracerDriver } from "#core/drivers/otlp-tracer.driver";
import { OtlpOptions } from "#core/schemas/otlp-options.schema";

/** A secret store with nothing in it: the collector's headers are not under test here. */
class NoSecrets extends SecretStore {
  get(): string | undefined {
    return undefined;
  }
}

/** The standard variable, as a process would carry it. */
const FROM_VARIABLE = { OTEL_EXPORTER_OTLP_ENDPOINT: "https://otlp-variable.example.test" };

/** Runway's `config.logger.otlp` of one environment, with and without an endpoint. */
const RUNWAY = { endpoint: "https://otlp-runway.example.test" };
const RUNWAY_WITHOUT_ENDPOINT = { serviceName: "orders" };

describe("OtlpConfig", () => {
  it("is a configuration keyed logger.otlp", () => {
    expect(new OtlpConfig()).toBeInstanceOf(Config);
    expect(configKey(OtlpConfig, "logger")).toBe("logger.otlp");
  });

  it("builds with the shipped defaults, which equal the shape's initializers", () => {
    expect(schemaOf(OtlpOptions)).toBe(OTLP_CONFIG_SCHEMA);
    expect({ ...new OtlpOptions() }).toEqual(OTLP_CONFIG_SCHEMA.parse({}));
    expect({ ...buildConfig(OtlpConfig) }).toEqual(OTLP_CONFIG_SCHEMA.parse({}));
  });

  it("refuses bad values", () => {
    for (const values of [
      { endpoint: "nope" },
      { headersSecret: "lower" },
      { batchSize: 0 },
      { traceSampleRatio: 1.5 },
      { metricIntervalMs: 10 },
    ])
      expect(() => buildConfig(OtlpConfig, { values })).toThrow(ConfigInvalidError);
  });
});

describe("OtlpConfig's collector: runway, else OTEL_EXPORTER_OTLP_ENDPOINT, else none", () => {
  let fetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetch = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("takes runway's endpoint over the variable", () => {
    expect(buildConfig(OtlpConfig, { env: FROM_VARIABLE, values: RUNWAY }).endpoint).toBe(
      RUNWAY.endpoint,
    );
  });

  it("uses the variable when runway sets no endpoint", () => {
    expect(buildConfig(OtlpConfig, { env: FROM_VARIABLE }).endpoint).toBe(
      FROM_VARIABLE.OTEL_EXPORTER_OTLP_ENDPOINT,
    );
    const config = buildConfig(OtlpConfig, { env: FROM_VARIABLE, values: RUNWAY_WITHOUT_ENDPOINT });
    expect(config.endpoint).toBe(FROM_VARIABLE.OTEL_EXPORTER_OTLP_ENDPOINT);
    expect(config.serviceName).toBe("orders");
  });

  it("reads no other OpenTelemetry variable", () => {
    const config = buildConfig(OtlpConfig, {
      env: {
        OTEL_SERVICE_NAME: "from-variable",
        OTEL_EXPORTER_OTLP_HEADERS: "authorization=x",
        OTEL_TRACES_SAMPLER_ARG: "0.5",
      },
    });
    expect({ ...config }).toEqual(OTLP_CONFIG_SCHEMA.parse({}));
  });

  it("sends spans to the variable's collector when runway sets none", async () => {
    const driver = new OtlpTracerDriver(
      buildConfig(OtlpConfig, { env: FROM_VARIABLE }),
      new NoSecrets(),
    );
    await driver.span("work", {}, async () => 1);
    await driver.flush();
    expect(fetch.mock.calls.map((call) => call[0])).toEqual([
      "https://otlp-variable.example.test/v1/traces",
    ]);
  });

  it("sends nothing with neither a runway endpoint nor the variable", async () => {
    const driver = new OtlpTracerDriver(
      buildConfig(OtlpConfig, { env: {}, values: RUNWAY_WITHOUT_ENDPOINT }),
      new NoSecrets(),
    );
    await expect(driver.span("work", {}, async () => 42)).resolves.toBe(42);
    await driver.flush();
    expect(fetch).not.toHaveBeenCalled();
  });
});

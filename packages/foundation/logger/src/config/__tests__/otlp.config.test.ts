/**
 * Stackra file contract:
 * Purpose: unit tests of `OtlpConfig`, `OtlpOptions` and `OTLP_CONFIG_SCHEMA`: keyed `logger.otlp`, built with the
 *          shipped defaults, registered with its schema, and refusing a non-URL endpoint, a bad secret name, a zero
 *          batch, a sample ratio above 1 or a sub-second metric interval; and the collector's order: runway's
 *          `endpoint` wins over `OTEL_EXPORTER_OTLP_ENDPOINT`, the variable is used when runway sets none, and with
 *          neither nothing is sent; a malformed variable is ignored with one warning naming it (never its value), a
 *          malformed runway value still fails; the per-environment trace sample shares and the runtime-only running
 *          environment (STA-3956); and the committed manifest asks runway's secret sync for no new name.
 * Boundary: test only; `fetch` is stubbed, so nothing leaves the process. The environment is a plain record handed to
 *           `buildConfig`, never the process's own.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0294 (decisions 19, 20 and 26); the loop 1 amendment of 2026-12-04
 *                     (A8, question 3).
 */
import { readFileSync } from "node:fs";

import { buildConfig, Config, ConfigInvalidError, configKey } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { schemaOf } from "@stackra/validation";
import { vi } from "vitest";

import { OtlpConfig } from "#config/otlp.config";
import { OTLP_CONFIG_SCHEMA } from "#core/constants/otlp-config-schema.constant";
import { collectorEndpoint } from "#core/functions/collector-endpoint.function";
import { OtlpTracerDriver } from "#core/drivers/otlp-tracer.driver";
import { TRACE_SAMPLE_RATIOS } from "#core/constants/trace-sample-ratios.constant";
import { traceSampleRatio } from "#core/functions/trace-sample-ratio.function";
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
      { exportTimeoutMs: 10 },
      { traceSampleRatios: { ...TRACE_SAMPLE_RATIOS, production: 2 } },
    ])
      expect(() => buildConfig(OtlpConfig, { values })).toThrow(ConfigInvalidError);
  });
});

/** The share of new traces sampled when the runtime names `STACKRA_ENVIRONMENT`. */
const at = (STACKRA_ENVIRONMENT: string): number =>
  traceSampleRatio(buildConfig(OtlpConfig, { env: { STACKRA_ENVIRONMENT } }));

describe("OtlpConfig's per-environment trace sampling (STA-3956)", () => {
  it("samples all new traces before production and one in ten in production by default", () => {
    expect(at("dev")).toBe(1);
    expect(at("staging")).toBe(TRACE_SAMPLE_RATIOS.staging);
    expect(at("production")).toBe(0.1);
  });

  it("lets runway set one environment's share, or one share for every environment", () => {
    const env = { STACKRA_ENVIRONMENT: "production" };
    expect(
      traceSampleRatio(
        buildConfig(OtlpConfig, {
          env,
          values: { traceSampleRatios: { ...TRACE_SAMPLE_RATIOS, production: 0.25 } },
        }),
      ),
    ).toBe(0.25);
    expect(
      traceSampleRatio(buildConfig(OtlpConfig, { env, values: { traceSampleRatio: 1 } })),
    ).toBe(1);
  });

  it("reads the running environment from the runtime only, never from runway", () => {
    expect(() =>
      buildConfig(OtlpConfig, { values: { runningEnvironment: "production" } }),
    ).toThrow();
    expect(() => buildConfig(OtlpConfig, { env: { STACKRA_ENVIRONMENT: "prod" } })).toThrow(
      ConfigInvalidError,
    );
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
    vi.restoreAllMocks();
  });

  it("takes runway's endpoint over the variable", () => {
    const config = buildConfig(OtlpConfig, { env: FROM_VARIABLE, values: RUNWAY });
    expect(collectorEndpoint(config)).toBe(RUNWAY.endpoint);
  });

  it("uses the variable when runway sets no endpoint", () => {
    expect(collectorEndpoint(buildConfig(OtlpConfig, { env: FROM_VARIABLE }))).toBe(
      FROM_VARIABLE.OTEL_EXPORTER_OTLP_ENDPOINT,
    );
    const config = buildConfig(OtlpConfig, { env: FROM_VARIABLE, values: RUNWAY_WITHOUT_ENDPOINT });
    expect(collectorEndpoint(config)).toBe(FROM_VARIABLE.OTEL_EXPORTER_OTLP_ENDPOINT);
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

  it("ignores a malformed variable with one warning naming it, never failing boot or printing the value", async () => {
    const env = { OTEL_EXPORTER_OTLP_ENDPOINT: "collector-without-a-scheme" };
    const config = buildConfig(OtlpConfig, { env });
    const warn = vi.fn();
    expect(collectorEndpoint(config, warn)).toBe("");
    expect(collectorEndpoint(config, warn)).toBe("");
    expect(warn).toHaveBeenCalledTimes(1);
    const [line] = warn.mock.calls[0] as [string];
    expect(line).toContain("OTEL_EXPORTER_OTLP_ENDPOINT");
    expect(line).not.toContain(env.OTEL_EXPORTER_OTLP_ENDPOINT);
    // The drivers built on it send nothing; their warning goes to the console once.
    const console = vi.spyOn(globalThis.console, "warn").mockImplementation(() => undefined);
    const driver = new OtlpTracerDriver(
      buildConfig(OtlpConfig, { env: { OTEL_EXPORTER_OTLP_ENDPOINT: "also not a url" } }),
      new NoSecrets(),
    );
    await driver.span("work", {}, async () => 1);
    await driver.flush();
    expect(fetch).not.toHaveBeenCalled();
    expect(console).toHaveBeenCalledTimes(1);
  });

  it("still fails boot on a malformed runway endpoint, whatever the variable holds", () => {
    expect(() =>
      buildConfig(OtlpConfig, { env: FROM_VARIABLE, values: { endpoint: "nope" } }),
    ).toThrow(ConfigInvalidError);
  });
});

describe("the committed manifest and runway's secret sync (review M3)", () => {
  /** The env rows of the logger's own committed manifest, as gen wrote them. */
  const rows = (
    JSON.parse(
      readFileSync(new URL("../../../stackra.manifest.json", import.meta.url), "utf8"),
    ) as {
      env?: { name: string; kind: string; field: string }[];
    }
  ).env;

  it("lists the endpoint variable as a public row, which the sync skips", () => {
    expect(rows).toContainEqual(
      expect.objectContaining({
        name: "OTEL_EXPORTER_OTLP_ENDPOINT",
        kind: "public",
        field: "fallbackEndpoint",
      }),
    );
    // runway's deploy plan syncs every row whose kind is not public: a logger host gains no name there.
    // Beside it, only the runtime's own STACKRA_ENVIRONMENT (STA-2844, read into `runningEnvironment` by STA-3956),
    // which the IAM, identity and tenancy stores already declare: the logger adds no new name to the sync.
    expect((rows ?? []).filter((row) => row.kind !== "public").map((row) => row.name)).toEqual([
      "STACKRA_ENVIRONMENT",
    ]);
  });
});

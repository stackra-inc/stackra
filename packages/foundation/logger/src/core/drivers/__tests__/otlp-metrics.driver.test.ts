/**
 * Stackra file contract:
 * Purpose: unit tests of `OtlpMetricsDriver`: it is the `Metrics` port; counters, gauges and histograms are POSTed to
 *          `<endpoint>/v1/metrics` as OTLP/JSON (cumulative monotonic sums, gauges, cumulative explicit-bucket
 *          histograms) with one data point per attribute set; values stay cumulative across exports; the interval
 *          exports on its own; bad values and a failing collector never reach the caller; and a series the cap refuses
 *          is counted and exported with the drop ledger as `telemetry.dropped{signal, reason}` (STA-3956).
 * Boundary: test only; `fetch` is stubbed and timers are faked, so nothing leaves the process.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0184 (decision 1).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { HTTP_SERVER_DURATION, Metrics } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { OtlpConfig } from "#config/otlp.config";
import { HISTOGRAM_BOUNDS } from "#core/constants/histogram-bounds.constant";
import { TELEMETRY_DROPPED_METRIC } from "#core/constants/telemetry-dropped-metric.constant";
import { OtlpMetricsDriver } from "#core/drivers/otlp-metrics.driver";
import { resetTelemetryDrops } from "#core/functions/reset-telemetry-drops.function";
import { telemetryDrops } from "#core/functions/telemetry-drops.function";

class NoSecrets extends SecretStore {
  get(): string | undefined {
    return undefined;
  }
}

interface SentMetric {
  name: string;
  unit?: string;
  sum?: { aggregationTemporality: number; isMonotonic: boolean; dataPoints: Point[] };
  gauge?: { dataPoints: Point[] };
  histogram?: { aggregationTemporality: number; dataPoints: Point[] };
}

interface Point {
  attributes: { key: string; value: Record<string, unknown> }[];
  startTimeUnixNano: string;
  timeUnixNano: string;
  asDouble?: number;
  count?: string;
  sum?: number;
  min?: number;
  max?: number;
  explicitBounds?: number[];
  bucketCounts?: string[];
}

function driver(values: Record<string, unknown> = {}): OtlpMetricsDriver {
  return new OtlpMetricsDriver(
    buildConfig(OtlpConfig, {
      values: { endpoint: "https://otlp.example.test", serviceName: "orders", ...values },
    }),
    new NoSecrets(),
  );
}

/** The metrics of request `index`. */
function metrics(fetch: ReturnType<typeof vi.fn>, index: number): SentMetric[] {
  const body = JSON.parse(
    String((fetch.mock.calls[index]?.[1] as RequestInit | undefined)?.body),
  ) as {
    resourceMetrics: { scopeMetrics: { metrics: SentMetric[] }[] }[];
  };
  return body.resourceMetrics[0]?.scopeMetrics[0]?.metrics ?? [];
}

let fetch: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  fetch = vi.fn(async () => new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetch);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  // The drop ledger is per process: each test starts from an empty one.
  resetTelemetryDrops();
});

describe(OtlpMetricsDriver, () => {
  it("is Metrics", () => {
    expect(driver()).toBeInstanceOf(Metrics);
  });

  it("exports cumulative sums per attribute set, gauges and explicit-bucket histograms", async () => {
    const meter = driver();
    meter.counter("orders.created", 1, { scopeId: "s1" });
    meter.counter("orders.created", 2, { scopeId: "s1" });
    meter.counter("orders.created", 5, { scopeId: "s2" });
    meter.gauge("outbox.depth", 7);
    meter.gauge("outbox.depth", 3);
    meter.histogram("orders.create.duration_ms", 4);
    meter.histogram("orders.create.duration_ms", 30);
    meter.histogram("orders.create.duration_ms", 99_999);
    await meter.flush();
    const [url] = fetch.mock.calls[0] as [string];
    expect(url).toBe("https://otlp.example.test/v1/metrics");
    const [sum, gauge, histogram] = metrics(fetch, 0);
    expect(sum?.name).toBe("orders.created");
    expect(sum?.sum).toMatchObject({ aggregationTemporality: 2, isMonotonic: true });
    expect(sum?.sum?.dataPoints.map((point) => [point.attributes, point.asDouble])).toEqual([
      [[{ key: "scopeId", value: { stringValue: "s1" } }], 3],
      [[{ key: "scopeId", value: { stringValue: "s2" } }], 5],
    ]);
    expect(gauge).toMatchObject({ name: "outbox.depth", gauge: { dataPoints: [{ asDouble: 3 }] } });
    const point = histogram?.histogram?.dataPoints[0];
    expect(histogram?.histogram?.aggregationTemporality).toBe(2);
    expect(point).toMatchObject({ count: "3", sum: 100_033, min: 4, max: 99_999 });
    expect(point?.explicitBounds).toEqual([...HISTOGRAM_BOUNDS]);
    const buckets = point?.bucketCounts ?? [];
    expect(buckets).toHaveLength(HISTOGRAM_BOUNDS.length + 1);
    expect(buckets[HISTOGRAM_BOUNDS.indexOf(5)]).toBe("1");
    expect(buckets[HISTOGRAM_BOUNDS.indexOf(50)]).toBe("1");
    expect(buckets.at(-1)).toBe("1");
    expect(BigInt(point?.timeUnixNano ?? 0)).toBeGreaterThanOrEqual(
      BigInt(point?.startTimeUnixNano ?? 0),
    );
  });

  it("buckets a histogram by its advised bounds and writes its unit", async () => {
    const meter = driver();
    const { name, unit, bounds } = HTTP_SERVER_DURATION;
    const attributes = { "http.route": "/orders", "http.response.status_code": 200 };
    meter.histogram(name, 0.004, attributes, { unit, bounds });
    meter.histogram(name, 0.25, attributes, { unit, bounds });
    meter.histogram(name, 0.3, attributes, { unit, bounds });
    meter.histogram(name, 12, attributes, { unit, bounds });
    meter.histogram("orders.create.duration_ms", 4);
    await meter.flush();
    const [seconds, millis] = metrics(fetch, 0);
    expect(seconds?.name).toBe("http.server.request.duration");
    expect(seconds?.unit).toBe("s");
    const point = seconds?.histogram?.dataPoints[0];
    expect(point?.explicitBounds).toEqual([...bounds]);
    const buckets = point?.bucketCounts ?? [];
    expect(buckets).toHaveLength(bounds.length + 1);
    expect(buckets[bounds.indexOf(0.005)]).toBe("1");
    expect(buckets[bounds.indexOf(0.25)]).toBe("1");
    expect(buckets[bounds.indexOf(0.5)]).toBe("1");
    expect(buckets.at(-1)).toBe("1");
    expect(millis?.unit).toBeUndefined();
    expect(millis?.histogram?.dataPoints[0]?.explicitBounds).toEqual([...HISTOGRAM_BOUNDS]);
  });

  it("falls back to the default bounds when the advised ones are unusable", async () => {
    const meter = driver();
    meter.histogram("a", 1, { case: "empty" }, { bounds: [] });
    meter.histogram("a", 1, { case: "descending" }, { bounds: [1, 0.5] });
    meter.histogram("a", 1, { case: "infinite" }, { bounds: [1, Number.POSITIVE_INFINITY] });
    await meter.flush();
    const points = metrics(fetch, 0)[0]?.histogram?.dataPoints ?? [];
    expect(points).toHaveLength(3);
    for (const point of points) expect(point.explicitBounds).toEqual([...HISTOGRAM_BOUNDS]);
  });

  it("keeps values cumulative across exports, and exports on its interval", async () => {
    const meter = driver({ metricIntervalMs: 1000, flushIntervalMs: 100 });
    meter.counter("jobs.run", 2);
    vi.advanceTimersByTime(1000);
    vi.advanceTimersByTime(100);
    meter.counter("jobs.run", 1);
    await meter.onApplicationShutdown();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(metrics(fetch, 0)[0]?.sum?.dataPoints[0]?.asDouble).toBe(2);
    expect(metrics(fetch, 1)[0]?.sum?.dataPoints[0]?.asDouble).toBe(3);
  });

  it("ignores bad values, counts what the series cap drops and never throws when the collector fails", async () => {
    fetch.mockRejectedValue(new Error("down"));
    // batchSize 1: each point is its own request, so the export queue (also maxQueue) never overflows here.
    const meter = driver({ maxQueue: 1, batchSize: 1 });
    expect(() => {
      meter.counter("a", -1);
      meter.counter("a", Number.NaN);
      meter.histogram("b", Number.POSITIVE_INFINITY);
      meter.gauge("c", 1);
      meter.gauge("d", 1);
    }).not.toThrow();
    const flushed = meter.flush();
    // Past the longest retry pause (750 ms); `runAllTimers` would spin the export interval forever.
    await vi.advanceTimersByTimeAsync(1000);
    await expect(flushed).resolves.toBeUndefined();
    expect(metrics(fetch, 0).map((metric) => metric.name)).toEqual(["c"]);
    // The series `d` the cap refused is counted, never silent: telemetry.dropped{signal: metrics, reason: series_cap}.
    expect(telemetryDrops()).toContainEqual({ signal: "metrics", reason: "series_cap", count: 1 });
    // Both requests failed on their try and their one retry.
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(meter.dropped).toBe(2);
  });

  it("exports the drop ledger as the counter telemetry.dropped{signal, reason} (STA-3956)", async () => {
    const meter = driver();
    meter.counter("jobs.run", 1);
    meter.gauge("x", 1, { a: "1" });
    const capped = driver({ maxQueue: 1 });
    capped.gauge("y", 1, { a: "1" });
    capped.gauge("y", 1, { a: "2" });
    await meter.flush();
    const dropped = metrics(fetch, 0).find((metric) => metric.name === TELEMETRY_DROPPED_METRIC);
    expect(dropped?.sum?.isMonotonic).toBe(true);
    expect(dropped?.sum?.dataPoints[0]?.asDouble).toBe(1);
    expect(dropped?.sum?.dataPoints[0]?.attributes).toEqual(
      expect.arrayContaining([
        { key: "signal", value: { stringValue: "metrics" } },
        { key: "reason", value: { stringValue: "series_cap" } },
      ]),
    );
  });

  it("records nothing without an endpoint", async () => {
    const meter = driver({ endpoint: "" });
    meter.counter("a", 1);
    await meter.flush();
    expect(fetch).not.toHaveBeenCalled();
  });
});

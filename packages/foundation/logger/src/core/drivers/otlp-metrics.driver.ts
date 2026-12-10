/**
 * Stackra file contract:
 * Purpose: the OTLP driver of the `Metrics` port (driver name `otlp`): counters, histograms and gauges are aggregated in
 *          memory per name and attribute set, and every `metricIntervalMs` their cumulative values are POSTed as
 *          OTLP/JSON to `<endpoint>/v1/metrics` (monotonic sums, gauges, explicit-bucket histograms). A histogram is
 *          bucketed by the bounds its first recording advises (`HistogramOptions`, e.g. the seconds bounds of
 *          `HTTP_SERVER_DURATION`) and carries the advised unit, else by `HISTOGRAM_BOUNDS` (milliseconds).
 * Boundary: no vendor SDK: web-standard `fetch` only. Recording never throws: a negative counter delta or a non-finite
 *           value is ignored, and past `maxQueue` distinct series a new one is dropped, so a runaway attribute cannot
 *           grow memory without bound. Attributes are bounded before they are recorded (`boundMetricAttributes`: an
 *           id, personal or per-request key, or an identifier or long value, is dropped and counted in
 *           `droppedAttributes`), and past `METRIC_ATTRIBUTE_LIMITS.maxSeriesPerMetric` attribute sets of one metric a
 *           new set is recorded in that metric's `otel.metric.overflow` set (counted in `overflowed`), so no
 *           recording is lost and no label grows without bound. Values are cumulative, so a lost send loses no count: the next export carries
 *           it. With no endpoint nothing is recorded. `flush()` and shutdown export once more and wait. Advised bounds
 *           that are empty, not finite or not strictly ascending are ignored for the default.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1: OpenTelemetry, OTLP for every signal); ADR 0147 (decision 3; amendment
 *                     2026-12-09, STA-3957: bounded labels); ADR 0173.
 */
import type { SecretStore } from "@stackra/config/contracts";
import { Driver } from "@stackra/container";
import { boundMetricAttributes, METRIC_ATTRIBUTE_LIMITS, Metrics } from "@stackra/contracts";
import type { HistogramOptions, TraceAttributes } from "@stackra/contracts";

import type { OtlpConfig } from "#config/otlp.config";
import { HISTOGRAM_BOUNDS } from "#core/constants/histogram-bounds.constant";
import { collectorEndpoint } from "#core/functions/collector-endpoint.function";
import { otlpExporter } from "#core/functions/otlp-exporter.function";
import { otlpMetricsBody } from "#core/functions/otlp-metrics-body.function";
import type { MetricPoint } from "#core/types/metric-point.type";
import type { OtlpExporter } from "#core/types/otlp-exporter.type";

/** True when `bounds` is a usable explicit-bucket list: not empty, finite and strictly ascending. */
function validBounds(bounds: readonly number[] | undefined): bounds is readonly number[] {
  return (
    bounds !== undefined &&
    bounds.length > 0 &&
    bounds.every(
      (bound, index) =>
        Number.isFinite(bound) && (index === 0 || bound > (bounds[index - 1] ?? bound)),
    )
  );
}

/** One aggregated series: a metric name, kind and attribute set. */
interface Series {
  readonly kind: MetricPoint["kind"];
  readonly name: string;
  readonly attributes: TraceAttributes;
  /** A histogram's bucket upper bounds, fixed when the series starts. */
  readonly bounds: readonly number[];
  /** A histogram's advised unit, when one was given. */
  readonly unit: string | undefined;
  value: number;
  count: number;
  min: number;
  max: number;
  readonly bucketCounts: number[];
}

/**
 * Sends metrics to an OpenTelemetry collector.
 *
 * @example
 * metrics.counter("orders.created", 1, { channel: "web" });
 * metrics.histogram("orders.create.duration_ms", 42);
 * metrics.histogram("http.server.request.duration", 0.042, {}, { unit: "s", bounds: [0.005, 0.01, 0.025] });
 * await metrics.flush();
 */
export class OtlpMetricsDriver extends Driver(Metrics) {
  private readonly config: OtlpConfig;

  /** Whether a collector is set (runway's endpoint, else a well-formed OTEL_EXPORTER_OTLP_ENDPOINT), read once. */
  private readonly sends: boolean;

  private readonly exporter: OtlpExporter<MetricPoint>;

  private readonly series = new Map<string, Series>();

  /** The attribute sets each metric holds, by metric name, for the per-metric series limit. */
  private readonly perMetric = new Map<string, number>();

  /** Attributes dropped by the bound so far. */
  private droppedAttributeCount = 0;

  /** Recordings folded into a metric's overflow set so far. */
  private overflowCount = 0;

  private readonly startMs = Date.now();

  private timer: ReturnType<typeof setInterval> | undefined;

  /**
   * @param config - the collector, the service name, the headers secret's name, the bounds and the interval.
   * @param secrets - the store the headers are read from.
   */
  constructor(config: OtlpConfig, secrets: SecretStore) {
    super();
    this.config = config;
    this.sends = collectorEndpoint(config) !== "";
    this.exporter = otlpExporter(config, secrets, "metrics", (batch) =>
      otlpMetricsBody(batch, config.serviceName),
    );
  }

  /** Points dropped so far (queue overflow, or a batch the collector refused or never answered). */
  get dropped(): number {
    return this.exporter.dropped;
  }

  /** Attributes dropped so far because they named an id, a person or a request, or carried an identifier value. */
  get droppedAttributes(): number {
    return this.droppedAttributeCount;
  }

  /** Recordings folded into an `otel.metric.overflow` set so far, past a metric's attribute-set limit. */
  get overflowed(): number {
    return this.overflowCount;
  }

  /** Exports once more and stops the interval before the container closes. */
  async onApplicationShutdown(): Promise<void> {
    clearInterval(this.timer);
    this.timer = undefined;
    await this.flush();
  }

  /** Adds `delta` to the counter; a negative or non-finite delta is ignored. */
  counter(name: string, delta: number, attributes: TraceAttributes = {}): void {
    if (!Number.isFinite(delta) || delta < 0) return;
    const series = this.at("sum", name, attributes);
    if (series !== undefined) series.value += delta;
  }

  /** Records `value` in the histogram, bucketed by the advised bounds; a non-finite value is ignored. */
  histogram(
    name: string,
    value: number,
    attributes: TraceAttributes = {},
    options: HistogramOptions = {},
  ): void {
    if (!Number.isFinite(value)) return;
    const series = this.at("histogram", name, attributes, options);
    if (series === undefined) return;
    series.value += value;
    series.count += 1;
    series.min = Math.min(series.min, value);
    series.max = Math.max(series.max, value);
    const found = series.bounds.findIndex((bound) => value <= bound);
    const bucket = found === -1 ? series.bounds.length : found;
    series.bucketCounts[bucket] = (series.bucketCounts[bucket] ?? 0) + 1;
  }

  /** Sets the gauge; a non-finite value is ignored. */
  gauge(name: string, value: number, attributes: TraceAttributes = {}): void {
    if (!Number.isFinite(value)) return;
    const series = this.at("gauge", name, attributes);
    if (series !== undefined) series.value = value;
  }

  /** Exports the current values and resolves once every send has finished or failed. */
  flush(): Promise<void> {
    this.collect();
    return this.exporter.flush();
  }

  /** The series of `kind`, `name` and `attributes`, made on first use; `undefined` when recording is off or full. */
  private at(
    kind: MetricPoint["kind"],
    name: string,
    attributes: TraceAttributes,
    options: HistogramOptions = {},
  ): Series | undefined {
    // No collector: nothing is recorded.
    if (!this.sends) return undefined;
    const bounded = boundMetricAttributes(attributes);
    this.droppedAttributeCount += bounded.dropped;
    let kept = bounded.attributes;
    let key = this.keyOf(kind, name, kept);
    let series = this.series.get(key);
    // A new attribute set past the metric's limit is recorded in the metric's overflow set instead.
    if (
      series === undefined &&
      (this.perMetric.get(name) ?? 0) >= METRIC_ATTRIBUTE_LIMITS.maxSeriesPerMetric
    ) {
      this.overflowCount += 1;
      kept = { [METRIC_ATTRIBUTE_LIMITS.overflowAttribute]: true };
      key = this.keyOf(kind, name, kept);
      series = this.series.get(key);
    }
    if (series === undefined) {
      if (this.series.size >= this.config.maxQueue) return undefined;
      const bounds = validBounds(options.bounds) ? [...options.bounds] : HISTOGRAM_BOUNDS;
      series = {
        kind,
        name,
        attributes: { ...kept },
        bounds,
        unit: options.unit,
        value: 0,
        count: 0,
        min: Number.POSITIVE_INFINITY,
        max: Number.NEGATIVE_INFINITY,
        bucketCounts: Array.from({ length: bounds.length + 1 }, () => 0),
      };
      this.series.set(key, series);
      this.perMetric.set(name, (this.perMetric.get(name) ?? 0) + 1);
    }
    this.start();
    return series;
  }

  /** The series key of `kind`, `name` and `attributes`, the same for any key order. */
  private keyOf(kind: MetricPoint["kind"], name: string, attributes: TraceAttributes): string {
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts a fresh entries array nothing else holds; toSorted is ES2023 and the base lib is ES2022
    return `${kind}\u0000${name}\u0000${JSON.stringify(Object.entries(attributes).sort(([a], [b]) => (a < b ? -1 : 1)))}`;
  }

  /** Queues one point per series with the values as they are now. */
  private collect(): void {
    const timeMs = Date.now();
    for (const series of this.series.values()) {
      const base = {
        name: series.name,
        attributes: series.attributes,
        startMs: this.startMs,
        timeMs,
      };
      if (series.kind !== "histogram") {
        this.exporter.push({ ...base, kind: series.kind, value: series.value });
        continue;
      }
      if (series.count === 0) continue;
      this.exporter.push({
        ...base,
        kind: "histogram",
        count: series.count,
        sum: series.value,
        min: series.min,
        max: series.max,
        bounds: series.bounds,
        bucketCounts: [...series.bucketCounts],
        ...(series.unit === undefined ? {} : { unit: series.unit }),
      });
    }
  }

  /** Starts the export interval once. */
  private start(): void {
    if (this.timer !== undefined) return;
    this.timer = setInterval(() => this.collect(), this.config.metricIntervalMs);
    // The export interval must not keep a Node process alive; Workers and browsers have no `unref`.
    (this.timer as { unref?: () => void }).unref?.();
  }
}

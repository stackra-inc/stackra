/**
 * Stackra file contract:
 * Purpose: the Metrics port: records operational numbers (counters, histograms and gauges) that a host exports as
 *          OpenTelemetry metrics, so a service, a worker and a relay report their rates and latencies one way.
 * Boundary: an abstract class that is its own token. The OTLP driver ships in @stackra/logger (`OtlpMetricsDriver`, no
 *           vendor SDK); this package ships the no-op driver. Every call is synchronous and never throws: recording a
 *           number never fails its caller. Attributes are bounded codes, never ids or values: every driver passes them
 *           through `boundMetricAttributes` (an id-, personal- or secret-named key, a per-request key such as
 *           `url.full`, a UUID or public-id value and a value over 128 characters are dropped and counted) and holds
 *           each metric to `METRIC_ATTRIBUTE_LIMITS.maxSeriesPerMetric` attribute sets, folding the rest into the
 *           `otel.metric.overflow` set. This is operations telemetry, not usage metering (`MeterKind`, ADR 0216),
 *           which bills.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1: OpenTelemetry, OTLP for all three signals); ADR 0147 (decision 3); ADR
 *                     0263 (ports resolve by type); ADR 0147 (amendment 2026-12-09, STA-3957: bounded labels).
 */
import { Port } from "#core/bases/port.base";
import type { HistogramOptions } from "#core/types/histogram-options.type";
import type { TraceAttributes } from "#core/types/trace-attributes.type";

/**
 * The port that records counters, histograms and gauges for the metrics exporter.
 *
 * @example
 * this.metrics.counter("orders.created", 1, { channel: "web" }); // never an id: `scopeId` would be dropped
 * this.metrics.histogram("orders.create.duration_ms", latencyMs, { outcome: "ok" });
 * this.metrics.histogram("http.server.request.duration", 0.042, { "http.route": "/orders" }, { unit: "s", bounds });
 */
export abstract class Metrics extends Port {
  /** Adds `delta` (zero or more) to the monotonic counter `name`. */
  abstract counter(name: string, delta: number, attributes?: TraceAttributes): void;

  /**
   * Records one `value` in the histogram `name` (a duration in milliseconds, a size in bytes), bucketed by the
   * driver's default bounds unless `options` advises a unit and bounds of its own.
   */
  abstract histogram(
    name: string,
    value: number,
    attributes?: TraceAttributes,
    options?: HistogramOptions,
  ): void;

  /** Sets the gauge `name` to `value` (a queue depth, a pool size). */
  abstract gauge(name: string, value: number, attributes?: TraceAttributes): void;
}

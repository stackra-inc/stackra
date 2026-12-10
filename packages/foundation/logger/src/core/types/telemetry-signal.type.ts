/**
 * Stackra file contract:
 * Purpose: `TelemetrySignal`, the OTLP signal an exporter carries (`logs`, `traces`, `metrics`): the last segment of
 *          its `/v1/<signal>` path and the `signal` attribute of `telemetry.dropped` (STA-3956).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956).
 */

/** The OTLP signal an exporter sends, the last segment of its `/v1/<signal>` path. */
export type TelemetrySignal = "logs" | "traces" | "metrics";

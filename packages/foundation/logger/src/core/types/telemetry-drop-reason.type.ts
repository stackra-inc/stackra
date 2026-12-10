/**
 * Stackra file contract:
 * Purpose: `TelemetryDropReason`, why an OTLP exporter or the metrics driver's series cap dropped telemetry: the
 *          `reason` attribute of `telemetry.dropped` (STA-3956).
 * Boundary: a type only; a closed code, never an error message or a URL (ADR 0184 decision 6: no personal data in
 *           telemetry).
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956).
 */

/**
 * Why items were dropped:
 * - `queue_full`: past `maxQueue` while the collector was slow, the oldest items went first;
 * - `timeout`: the collector did not answer within `exportTimeoutMs`, on the try and on its one retry;
 * - `send_failed`: the request failed (a network error, a 408, a 429 or a 5xx) on the try and on its one retry;
 * - `rejected`: the collector refused the batch with another 4xx, which a retry cannot fix;
 * - `encode_failed`: the batch could not be encoded or the request not built;
 * - `series_cap`: the metrics driver already held `maxQueue` series, so a new series was not started.
 */
export type TelemetryDropReason =
  | "queue_full"
  | "timeout"
  | "send_failed"
  | "rejected"
  | "encode_failed"
  | "series_cap";

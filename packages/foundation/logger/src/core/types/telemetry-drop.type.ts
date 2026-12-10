/**
 * Stackra file contract:
 * Purpose: `TelemetryDrop`, one row of the per-process drop ledger (`telemetryDrops`) that the OTLP metrics driver
 *          exports as the monotonic counter `telemetry.dropped{signal, reason}` (STA-3956).
 * Boundary: a type only. Codes and a count, never a message or a URL: the ledger rides in the metrics themselves
 *           (ADR 0184 decision 6).
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956: the exporter never drops silently).
 */
import type { TelemetryDropReason } from "#core/types/telemetry-drop-reason.type";
import type { TelemetrySignal } from "#core/types/telemetry-signal.type";

/** One ledger row: the items of `signal` dropped for `reason` since the process started. */
export interface TelemetryDrop {
  /** The signal whose items were dropped. */
  readonly signal: TelemetrySignal;

  /** Why they were dropped. */
  readonly reason: TelemetryDropReason;

  /** How many, cumulative since the process started. */
  readonly count: number;
}

/**
 * Stackra file contract:
 * Purpose: `recordTelemetryDrop(signal, reason, count)`, how each OTLP exporter (logs, traces, metrics) and the
 *          metrics driver's series cap add to the per-process drop ledger (STA-3956), which the OTLP metrics driver
 *          exports as the monotonic counter `telemetry.dropped{signal, reason}`, so loss that used to be a private
 *          `dropped` number nobody read reaches a dashboard and an alert.
 * Boundary: writes `TELEMETRY_DROP_LEDGER` only. Never throws; a count that is not a positive finite number is ignored.
 *           Codes only, never a message: the rows ride in the metrics.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956).
 */
import { TELEMETRY_DROP_LEDGER } from "#core/constants/telemetry-drop-ledger.constant";
import type { TelemetryDropReason } from "#core/types/telemetry-drop-reason.type";
import type { TelemetrySignal } from "#core/types/telemetry-signal.type";

/**
 * Adds `count` items of `signal` dropped for `reason`.
 *
 * @example
 * recordTelemetryDrop("traces", "timeout", batch.length);
 */
export function recordTelemetryDrop(
  signal: TelemetrySignal,
  reason: TelemetryDropReason,
  count: number,
): void {
  if (!Number.isFinite(count) || count <= 0) return;
  const key = `${signal}\u0000${reason}`;
  TELEMETRY_DROP_LEDGER.set(key, {
    signal,
    reason,
    count: (TELEMETRY_DROP_LEDGER.get(key)?.count ?? 0) + count,
  });
}

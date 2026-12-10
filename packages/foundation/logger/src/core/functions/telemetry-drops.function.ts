/**
 * Stackra file contract:
 * Purpose: `telemetryDrops()`, every row of the per-process telemetry drop ledger (STA-3956): what the OTLP exporters
 *          and the metrics driver's series cap dropped, by signal and reason, cumulative since the process started.
 *          The OTLP metrics driver exports the rows as `telemetry.dropped{signal, reason}` on every collection.
 * Boundary: reads `TELEMETRY_DROP_LEDGER` only and returns a copy.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956).
 */
import { TELEMETRY_DROP_LEDGER } from "#core/constants/telemetry-drop-ledger.constant";
import type { TelemetryDrop } from "#core/types/telemetry-drop.type";

/**
 * Every ledger row, cumulative since the process started.
 *
 * @example
 * telemetryDrops(); // [{ signal: "traces", reason: "timeout", count: 100 }]
 */
export function telemetryDrops(): readonly TelemetryDrop[] {
  return [...TELEMETRY_DROP_LEDGER.values()];
}

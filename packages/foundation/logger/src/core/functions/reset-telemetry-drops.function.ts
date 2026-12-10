/**
 * Stackra file contract:
 * Purpose: `resetTelemetryDrops()`, empties the per-process telemetry drop ledger, for tests only (STA-3956): a running
 *          process never resets a cumulative counter.
 * Boundary: clears `TELEMETRY_DROP_LEDGER`; not exported from the package entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956).
 */
import { TELEMETRY_DROP_LEDGER } from "#core/constants/telemetry-drop-ledger.constant";

/**
 * Empties the ledger.
 *
 * @example
 * afterEach(() => resetTelemetryDrops());
 */
export function resetTelemetryDrops(): void {
  TELEMETRY_DROP_LEDGER.clear();
}

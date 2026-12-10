/**
 * Stackra file contract:
 * Purpose: `TELEMETRY_DROP_LEDGER`, the per-process telemetry drop ledger (STA-3956): `<signal>\u0000<reason>` to its
 *          row. `recordTelemetryDrop` adds to it, `telemetryDrops` reads it, and the OTLP metrics driver exports it as
 *          `telemetry.dropped{signal, reason}`.
 * Boundary: module state, one ledger per process (per Worker isolate), cumulative and never reset outside tests
 *           (`resetTelemetryDrops`), which matches the OTLP cumulative temporality the metrics driver uses. Internal:
 *           only the three functions over it are exported.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956).
 */
import type { TelemetryDrop } from "#core/types/telemetry-drop.type";

/** The ledger: `<signal>\u0000<reason>` to the row. */
export const TELEMETRY_DROP_LEDGER = new Map<string, TelemetryDrop>();

/**
 * Stackra file contract:
 * Purpose: `TELEMETRY_DROPPED_METRIC`, the name of the monotonic counter the OTLP metrics driver exports from the
 *          per-process drop ledger (STA-3956): `telemetry.dropped`, with the attributes `signal` (`logs`, `traces`,
 *          `metrics`) and `reason` (`TelemetryDropReason`). An alert on its rate is how an operator learns the
 *          pipeline is losing data.
 * Boundary: a name only, in the OpenTelemetry dotted style of the Stackra field dictionary (ADR 0147).
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1; amendment of 9 Dec 2026, STA-3956); ADR 0147 (decision 3).
 */

/** The counter of telemetry items dropped, by signal and reason. */
export const TELEMETRY_DROPPED_METRIC = "telemetry.dropped";

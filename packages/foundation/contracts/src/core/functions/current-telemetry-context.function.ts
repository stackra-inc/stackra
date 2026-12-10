/**
 * Stackra file contract:
 * Purpose: `currentTelemetryContext()`, the `TelemetryContext` of the work running where it is called: what the
 *          innermost `withTelemetryContext` around it laid down, merged with every one outside it.
 * Boundary: pure read. Outside every `withTelemetryContext`, or where the runtime has no async context, an empty
 *           context (never `undefined`), so a reader spreads it as it is.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decision 1; amendment of 2026-12-09: one correlation id); STA-3949.
 */
import { TELEMETRY_CONTEXT_STORE } from "#core/constants/telemetry-context-store.constant";
import type { TelemetryContext } from "#core/types/telemetry-context.type";

/** The empty context. */
const NONE: TelemetryContext = Object.freeze({});

/**
 * The ids of the running work.
 *
 * @example
 * const { correlationId, traceId } = currentTelemetryContext();
 */
export function currentTelemetryContext(): TelemetryContext {
  return TELEMETRY_CONTEXT_STORE?.getStore() ?? NONE;
}

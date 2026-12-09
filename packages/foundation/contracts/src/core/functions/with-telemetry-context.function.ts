/**
 * Stackra file contract:
 * Purpose: `withTelemetryContext(ids, work)`, runs `work` with `ids` added to the `TelemetryContext` around it: the
 *          given fields win, the others are kept from the enclosing context, so an adapter sets the correlation id, the
 *          action pipeline adds the tenant and the actor, and a span adds its trace and span ids, each without knowing
 *          the others.
 * Boundary: never changes what `work` does or answers; a field given as `undefined` keeps the enclosing value. Where
 *           the runtime has no async context (a browser) it only runs `work`.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (decision 1: request-scope context is added automatically; amendment of 2026-12-09: one
 *                     correlation id); STA-3949.
 */
import { TELEMETRY_CONTEXT_STORE } from "#core/constants/telemetry-context-store.constant";
import type { TelemetryContext } from "#core/types/telemetry-context.type";

/**
 * Runs `work` inside the enclosing telemetry context with `ids` laid over it.
 *
 * @example
 * await withTelemetryContext({ correlationId }, () => serve(request)); // every log line inside carries it
 */
export function withTelemetryContext<T>(
  ids: { readonly [Key in keyof TelemetryContext]?: string | undefined },
  work: () => T,
): T {
  const store = TELEMETRY_CONTEXT_STORE;
  if (store === undefined) return work();
  const merged: Record<string, string> = { ...store.getStore() };
  for (const [key, value] of Object.entries(ids))
    if (typeof value === "string" && value !== "") merged[key] = value;
  return store.run(Object.freeze(merged) as TelemetryContext, work);
}

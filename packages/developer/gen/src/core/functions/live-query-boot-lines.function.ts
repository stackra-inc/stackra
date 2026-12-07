/**
 * Stackra file contract:
 * Purpose: `liveQueryBootLines(events, live, note)`, the event-bus and live-query part of a generated boot, shared by
 *          the engine boot (`emitBoot`) and the Workers boot (`emitWorkerBoot`): the `EventBus` import and connect
 *          steps, the realtime imports and the refresh wiring of each live query (one `LiveQueryRefreshListener` per
 *          invalidating event route), and the `LIVE_QUERIES` table with the listener class declared after the imports.
 * Boundary: pure; prints exactly the lines both emitters printed before (their outputs stay byte for byte). `note` is
 *           each target's comment on how the refresh fans out (the one line that differs).
 * Runtime: isomorphic
 * Governing contract: ADR 0315 (decision 1: live queries); ADR 0542 (decision 1: the Workers boot).
 */
import { LIVE_QUERY_LISTENER } from "#core/constants/live-query-listener.constant";

/**
 * The imports, boot steps and declarations of the event bus and the live queries; all empty without `events`.
 *
 * @param events - whether the boot connects the event bus.
 * @param live - the `LIVE_QUERIES` rows (`liveQueryRows`); empty when the member has none or no realtime.
 * @param note - the comment line, indented, that opens the refresh wiring.
 * @example
 * const bus = liveQueryBootLines(true, liveQueryRows(manifest), "  // The relay fans the refresh out.");
 */
export function liveQueryBootLines(
  events: boolean,
  live: readonly string[],
  note: string,
): { readonly imports: string[]; readonly steps: string[]; readonly declarations: string[] } {
  if (!events) return { imports: [], steps: [], declarations: [] };
  const imports = [
    live.length > 0
      ? 'import { BroadcastAudience, type Event, EVENT_NAMES, EventBus, Listener, type ListenerContext } from "@stackra/events";'
      : 'import { EventBus } from "@stackra/events";',
  ];
  const steps = ["  const bus = container.get(EventBus);", "  bus.connect(container);"];
  if (live.length === 0) return { imports, steps, declarations: [] };
  imports.push(
    'import type { RecordedEvent } from "@stackra/events/contracts";',
    'import { type BroadcastRoute, liveQueryRoutes, RealtimeBroadcaster, RealtimeRelay } from "@stackra/realtime";',
  );
  steps.push(
    note,
    "  const realtime = container.has(RealtimeRelay) ? container.get(RealtimeRelay) : container.get(RealtimeBroadcaster);",
    "  const send = (record: RecordedEvent, route: BroadcastRoute): Promise<unknown> => realtime.broadcast(record, route);",
    "  for (const refresh of LIVE_QUERIES)",
    "    for (const route of liveQueryRoutes({",
    "      ...refresh,",
    "      invalidateOn: refresh.invalidateOn.map((eventName) => ({ eventName, prototype: {} })),",
    "    })) {",
    "      const type = EVENT_NAMES.byName.get(route.name);",
    "      if (type === undefined)",
    "        throw new Error(`the live query event ${route.name} is not registered: run stackra gen`);",
    "      bus.subscribe(type, new LiveQueryRefreshListener(send, route));",
    "    }",
  );
  const declarations = [
    "",
    "/** The live queries: each one's permission, refresh audience and invalidating events (wire names). */",
    "const LIVE_QUERIES: readonly {",
    "  readonly permission: string;",
    "  readonly audience: BroadcastAudience;",
    "  readonly invalidateOn: readonly string[];",
    "}[] = [",
    ...live,
    "];",
    ...LIVE_QUERY_LISTENER,
  ];
  return { imports, steps, declarations };
}

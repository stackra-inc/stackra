/**
 * Stackra file contract:
 * Purpose: `LIVE_QUERY_LISTENER`, the lines of the `LiveQueryRefreshListener` class a generated boot with live queries
 *          declares: it sends one live query refresh route of a committed event, data-free, under the query's
 *          permission.
 * Boundary: data only (source lines); shared by the engine boot (`emitBoot`) and the Workers boot (`emitWorkerBoot`),
 *           so both targets refresh live queries the same way.
 * Runtime: isomorphic
 * Governing contract: ADR 0315 (decision 1); ADR 0542 (decision 1: the Workers boot).
 */

/** The refresh listener and helpers a boot with live queries carries (ADR 0315 decision 1). */
export const LIVE_QUERY_LISTENER = [
  "",
  "/** Sends one live query refresh route of a committed event: data-free, under the query's permission. */",
  "class LiveQueryRefreshListener extends Listener {",
  "  private readonly send: (record: RecordedEvent, route: BroadcastRoute) => Promise<unknown>;",
  "",
  "  private readonly route: BroadcastRoute;",
  "",
  "  constructor(send: (record: RecordedEvent, route: BroadcastRoute) => Promise<unknown>, route: BroadcastRoute) {",
  "    super();",
  "    this.send = send;",
  "    this.route = route;",
  "  }",
  "",
  "  async handle(event: Event, ctx: ListenerContext): Promise<void> {",
  "    const meta = {",
  "      id: ctx.eventId,",
  "      occurredAt: ctx.occurredAt,",
  "      ...(ctx.scopeId === undefined ? {} : { scopeId: ctx.scopeId }),",
  "      ...(ctx.actor === undefined ? {} : { actor: ctx.actor }),",
  "    };",
  "    await this.send({ event, meta }, this.route);",
  "  }",
  "}",
];

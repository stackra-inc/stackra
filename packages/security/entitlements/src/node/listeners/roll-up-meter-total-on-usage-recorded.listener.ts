/**
 * Stackra file contract:
 * Purpose: `RollUpMeterTotalOnUsageRecordedListener`, the write side of the `postgres` `MeterTotals` driver: every
 *          `usage.recorded` event the action pipeline writes is added to its tenant's, scope's and meter's UTC-day row,
 *          so the plan check reads the period total of a quota without the usage service.
 * Boundary: subscribed by the type of the event parameter; runs after commit, in its own transaction and the event's
 *           scope, once per event id, and `PostgresMeterTotalsDriver.record` is idempotent on that id as well, so a
 *           redelivery counts nothing twice. It rolls up only while the host binds the `postgres` driver: with the
 *           usage service's `service` driver (or no `MeterTotals` at all) it does nothing, because the usage service
 *           keeps its own totals. Which driver runs is the host's configuration, never a branch here. The tenant comes
 *           from the transaction's `app.tenant_id`, never from the event's fields.
 * Runtime: node
 * Governing contract: ADR 0216 (decisions 1, 3, 4 and 5, as amended 2026-12-07); ADR 0078 (decision 4: listener
 *                     semantics); ADR 0294 (decisions 4 and 16); STA-3542.
 */
import type { UsageRecorded } from "@stackra/actions";
import type { Container } from "@stackra/container";
import { Listener, type ListenerContext } from "@stackra/events";

import { MeterTotals } from "#contracts/ports/meter-totals.port";
import { PostgresMeterTotalsDriver } from "#node/drivers/postgres-meter-totals.driver";

/**
 * Rolls one metered call into the Postgres totals.
 *
 * @example
 * await listener.handle(UsageRecorded.create({ meter: "ai.tokens", kind: MeterKind.Sum, value: 900, key, callId }), ctx);
 */
export class RollUpMeterTotalOnUsageRecordedListener extends Listener {
  /** The host's container, read for the bound `MeterTotals` at delivery time. */
  private readonly container: Container;

  /**
   * @param container - the host's container; the bound `MeterTotals` decides whether this listener rolls up.
   */
  constructor(container: Container) {
    super();
    this.container = container;
  }

  /** Adds the call's usage to its day row when the Postgres driver is the bound `MeterTotals`. */
  async handle(event: UsageRecorded, ctx: ListenerContext): Promise<void> {
    if (!this.container.has(MeterTotals)) return;
    const totals = this.container.get(MeterTotals);
    // the usage service's driver (or any other) keeps its own totals: nothing to roll up here
    if (!(totals instanceof PostgresMeterTotalsDriver)) return;
    const counted = await totals.record({
      eventId: ctx.eventId,
      meter: event.meter,
      kind: event.kind,
      value: event.value,
      ...(event.subject === undefined ? {} : { subject: event.subject }),
      ...(event.scopeId === undefined ? {} : { scopeId: event.scopeId }),
      occurredAt: ctx.occurredAt,
    });
    if (counted) ctx.audit({ meter: event.meter });
  }
}

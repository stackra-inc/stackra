/**
 * Stackra file contract:
 * Purpose: `MeterUsage`, one counted call as `PostgresMeterTotalsDriver.record` takes it: the `usage.recorded` event's
 *          meter, kind, value and distinct subject, its scope, its id and when it happened.
 * Boundary: a type only; the listener builds it from the event and its `ListenerContext`. The tenant is never a field:
 *           the row takes it from the transaction's `app.tenant_id`.
 * Runtime: node
 * Governing contract: ADR 0216 (decisions 1, 2 and 5, as amended 2026-12-07); STA-3542.
 */
import type { MeterKind } from "@stackra/contracts";

/** One metered call to roll up. */
export interface MeterUsage {
  /** The `usage.recorded` event's id; a second record of the same id changes nothing. */
  readonly eventId: string;

  /** The meter's name (`ai.tokens`). */
  readonly meter: string;

  /** How the meter aggregates. */
  readonly kind: MeterKind;

  /** The call's value: 1 for `count` and `unique`, the field's units for the others. */
  readonly value: number;

  /** The distinct value of a `unique` meter; hashed before it is stored. */
  readonly subject?: string;

  /** The call's scope id; absent for a platform call. */
  readonly scopeId?: string;

  /** When the call happened; it picks the UTC day and orders a `last` meter. */
  readonly occurredAt: Date;
}

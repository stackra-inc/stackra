/**
 * Stackra file contract:
 * Purpose: `recordAuditEvent`, the one way a surface outside the action pipeline audits a security or money event
 *          (STA-3958): it adds one to the event's counter, then writes one `AuditEntry` through the bound `AuditTrail`
 *          (the `postgres` driver chains it per tenant; the `outbox` driver writes it to the outbox in the caller's
 *          transaction), unless the event's sample rate leaves it out.
 * Boundary: every port is read from the optional `container` at call time and only when bound (`AuditTrail`, `Metrics`,
 *           `Logger`, `AuditConfig`, `ContextStorage`), so a host without one still runs, and a constructor never gains
 *           a required port. An event that names no actor or tenant takes the running call's (`ContextStorage`), so a
 *           ledger posting inside an action joins that action's tenant chain; outside every call it is the platform's.
 *           The sample rate is `AuditConfig.sampling[name]`, else the definition's `sampleRate`, else 1; the counter
 *           always counts. A trail that refuses the entry is logged as `audit_write_failed` and counted on
 *           `audit.write_failed`; it rejects only with `failClosed` (a money write whose evidence must commit with it,
 *           ADR 0212 decision 4), otherwise the surface's own answer stands.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decisions 1, 3 and 4, as amended 9 Dec 2026 by STA-3958); ADR 0184 (the counter);
 *                     configuration-not-code (the sample rate is a default an operator changes).
 */
import type { AnyClass, Container } from "@stackra/container";
import { ApiArea, Logger, Metrics, mintPublicId } from "@stackra/contracts";
import type { Actor, PublicId } from "@stackra/contracts";

import { AuditConfig } from "#config/audit.config";
import { AuditTrail } from "#contracts/ports/audit-trail.port";
import { ContextStorage } from "#contracts/ports/context-storage.port";
import type { AuditEntry } from "#contracts/types/audit-entry.type";
import { AUDIT_WRITE_FAILED } from "#core/constants/audit-write-failed.constant";
import { AUDIT_WRITE_FAILED_METRIC } from "#core/constants/audit-write-failed-metric.constant";
import { AUDIT_SYSTEM_ACTOR } from "#core/constants/audit-system-actor.constant";
import type { AuditEvent } from "#core/types/audit-event.type";

/** The bound instance of `port` in `container`, or `undefined` when there is none or it cannot be built. */
function bound<T extends object>(
  container: Container | undefined,
  port: AnyClass<T>,
): T | undefined {
  if (container === undefined) return undefined;
  try {
    return container.has(port) ? container.get(port) : undefined;
  } catch {
    // why: an unbuildable optional port is the same as an unbound one here; the surface's answer must not change
    return undefined;
  }
}

/**
 * The share of `event` written to the trail: the configured rate, else the definition's, else 1, clamped to 0..1.
 */
function sampleRateOf(container: Container | undefined, event: AuditEvent): number {
  const configured = bound(container, AuditConfig)?.sampling?.[event.event.name];
  const rate = configured ?? event.event.sampleRate ?? 1;
  return Math.min(1, Math.max(0, rate));
}

/** The actor and tenant of the call running now, when there is one: what an event that names neither belongs to. */
type RunningCall = { readonly actor?: Actor; readonly scopeId?: PublicId };

/** The running call's context, read from the bound `ContextStorage`; `undefined` outside every call. */
function runningCall(container: Container | undefined): RunningCall | undefined {
  try {
    return bound(container, ContextStorage)?.current() as RunningCall | undefined;
  } catch {
    // why: a storage that cannot answer is the same as no call
    return undefined;
  }
}

/** The audit entry of `event`, filed under a call descriptor of the surface that recorded it. */
function entryOf(event: AuditEvent, running: RunningCall | undefined): AuditEntry {
  const scopeId = event.scopeId ?? (event.actor === undefined ? running?.scopeId : undefined);
  return {
    call: {
      callId: event.callId ?? mintPublicId("aev"),
      type: event.source,
      kind: "action",
      key: event.event.key,
      actor: event.actor ?? running?.actor ?? AUDIT_SYSTEM_ACTOR,
      area: event.area ?? ApiArea.Platform,
      ...(scopeId === undefined ? {} : { scopeId }),
    },
    at: event.at ?? new Date(),
    outcome: event.outcome,
    ...(event.code === undefined ? {} : { code: event.code }),
    fields: Object.freeze({ ...event.fields }),
  };
}

/**
 * Counts `event` and writes its audit entry through the bound `AuditTrail`.
 *
 * @param container - where the optional ports are read from; absent, nothing is recorded.
 * @param event - the event, its outcome, actor, tenant and fields.
 * @param options - `failClosed`: reject when the trail refuses the entry, so the caller's transaction rolls back.
 * @returns `true` when an entry was written, `false` when none was (no trail bound, or sampled out).
 * @throws the trail's error, only with `failClosed`.
 * @example
 * await recordAuditEvent(this.container, {
 *   event: WEBHOOK_SIGNATURE_REJECTED,
 *   source: WebhookReceiver,
 *   outcome: "refused",
 *   code: "invalid_signature",
 *   fields: { integration: "resend" },
 *   labels: { integration: "resend" },
 * });
 */
export async function recordAuditEvent(
  container: Container | undefined,
  event: AuditEvent,
  options: { readonly failClosed?: boolean } = {},
): Promise<boolean> {
  const { name } = event.event;
  const metrics = bound(container, Metrics);
  try {
    metrics?.counter(name, 1, event.labels ?? {});
  } catch {
    // why: a failing metrics sink never blocks the audit entry behind it
  }
  const trail = bound(container, AuditTrail);
  if (trail === undefined) return false;
  const rate = sampleRateOf(container, event);
  if (rate < 1 && Math.random() >= rate) return false;
  try {
    await trail.record(entryOf(event, runningCall(container)));
    return true;
  } catch (error) {
    bound(container, Logger)?.error(AUDIT_WRITE_FAILED, {
      event: name,
      error: error instanceof Error ? error.name : typeof error,
    });
    try {
      metrics?.counter(AUDIT_WRITE_FAILED_METRIC, 1, { event: name });
    } catch {
      // why: as above, the counter never replaces the trail's error
    }
    if (options.failClosed === true) throw error;
    return false;
  }
}

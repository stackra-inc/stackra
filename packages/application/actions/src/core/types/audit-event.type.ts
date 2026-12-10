/**
 * Stackra file contract:
 * Purpose: `AuditEvent`, one typed security or money event that is not an action call (a failed sign-in, a rejected
 *          webhook signature, an IAM denial, a disabled endpoint, a payment status change, a ledger posting, STA-3958):
 *          its definition (`event`), how it ended, who and which tenant it concerns, and the fields the audit entry
 *          keeps. `recordAuditEvent` turns it into one `AuditEntry` of the `AuditTrail` port and one counter.
 * Boundary: a type only. The fields hold ids, codes, reasons and amounts; never a token, a secret, a signature, a body
 *           or an error message, which may quote a request. Counter labels are low-cardinality codes, never ids.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1, as amended 9 Dec 2026 by STA-3958: security and money events are audited,
 *                     never only a log line); ADR 0184 (the counter beside each).
 */
import type { AnyClass } from "@stackra/container";
import type { Actor, ApiArea, Json, PublicId } from "@stackra/contracts";

import type { AuditEventDefinition } from "#core/types/audit-event-definition.type";

/** One security or money event to audit. */
export interface AuditEvent {
  /** What happened: the event's name, audit key and default sample rate. */
  readonly event: AuditEventDefinition;

  /** The class that records it (the service, driver or action at the surface); the entry's `call.type`. */
  readonly source: AnyClass;

  /** `ok` for a change that happened, `refused` for a refusal, `failed` for an internal failure. */
  readonly outcome: "ok" | "refused" | "failed";

  /** The refusal or failure code (`sign_in_state_mismatch`, `invalid_signature`, `internal`); absent for `ok`. */
  readonly code?: string;

  /** Who acted; absent, the platform itself (`ActorKind.System`). */
  readonly actor?: Actor;

  /**
   * The tenant the event belongs to, so the entry joins that tenant's audit chain; absent, the actor's own, and with
   * neither the platform's chain (ADR 0212 as amended: a scope-less entry is kept, never dropped).
   */
  readonly scopeId?: PublicId;

  /** The API area the event arrived on; absent, `platform`. */
  readonly area?: ApiArea;

  /** The id the entry is filed under; absent, one is minted from the event's name. */
  readonly callId?: string;

  /** When it happened; absent, now. */
  readonly at?: Date;

  /** What the audit entry keeps beside the outcome: ids, codes and reasons only. */
  readonly fields: Readonly<Record<string, Json>>;

  /** The counter's labels: low-cardinality codes (a reason, a provider), never an id. */
  readonly labels?: Readonly<Record<string, string>>;
}

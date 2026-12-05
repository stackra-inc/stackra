/**
 * Stackra file contract:
 * Purpose: the `AuditSink` port: where the assistant server writes its audit trail: each decision press (accepted or
 *          refused), each write that ran after an approval, each hand-off, export and erase, as ids and counts.
 * Boundary: an abstract class that is its own token, keyed `ai.AuditSink`. One of the four ports ADR 0538 decision 28
 *           adds; the host's audit store binds it. It is not `@stackra/actions`' `AuditTrail`, which audits each
 *           action call of the pipeline (the tool calls themselves are audited there): this one records the
 *           assistant's own events, which are not action calls. A failed write never fails the person's turn.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28); ADR 0136 (decision 5: the pipeline audits every action).
 */
import { Port } from "@stackra/contracts";

import type { AssistantAuditEvent } from "#contracts/types/assistant-audit-event.type";

/**
 * Stores the assistant's audit trail.
 *
 * @example
 * await audit.record({ kind: "decision", at, principalId, threadId, runId, outcome: "ok", code: "approve" });
 */
export abstract class AuditSink extends Port {
  /** Type-only port key, so `DriverName<AuditSink>` narrows to this port's drivers. */
  declare readonly "~key": "ai.AuditSink";

  /** Stores `event`; resolves once it is written. */
  abstract record(event: AssistantAuditEvent): Promise<void>;
}

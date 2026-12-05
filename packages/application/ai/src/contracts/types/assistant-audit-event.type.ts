/**
 * Stackra file contract:
 * Purpose: `AssistantAuditEvent`, one entry of the assistant's audit trail: what happened (a decision, a write after
 *          an approval, a hand-off, an export, an erase), when, for whom, in which thread and run, how it ended and
 *          its counts.
 * Boundary: a type only. Ids, codes and counts only (`audit.record: ids_and_counts`): never message text, a prompt, a
 *           tool's arguments or output, a note, a ticket or a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `AuditSink`); ADR 0100 (decision 9).
 */
import type { AssistantServerConfig } from "#contracts/config/assistant-server-config.type";

/** One audit entry. */
export interface AssistantAuditEvent {
  /** What happened: one of the configuration's `audit.events`. */
  readonly kind: AssistantServerConfig["audit"]["events"][number];

  /** When it happened. */
  readonly at: Date;

  /** The person it happened for (the asker, the presser or the subject). */
  readonly principalId: string;

  /** The scope node they act in; absent for a platform caller. */
  readonly scopeId?: string | undefined;

  /** The thread, when there is one. */
  readonly threadId?: string | undefined;

  /** The run, when there is one. */
  readonly runId?: string | undefined;

  /** `ok`, or `refused` with its code. */
  readonly outcome: "ok" | "refused";

  /** The refusal or choice code (`approve`, `decision_used`, `forbidden`). */
  readonly code?: string | undefined;

  /** Counts (`threads`, `messages`, `runs`), never values. */
  readonly counts?: Readonly<Record<string, number>> | undefined;
}

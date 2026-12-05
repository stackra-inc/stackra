/**
 * Stackra file contract:
 * Purpose: `AssistantSnapshot`, what the assistant client shows the widget at one moment: its state, the transport's
 *          status, the thread and run, the decisions waiting, and the last refusal.
 * Boundary: a type only; an immutable value, replaced (never changed) on every event, so React reads it with
 *           `useSyncExternalStore`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 15 and 23).
 */
import type { AssistantClientState } from "#client/enums/assistant-client-state.enum";
import type { TransportStatus } from "#client/enums/transport-status.enum";
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { DecisionRequest } from "#contracts/wire/decision-request.type";

/** The client's state at one moment. */
export interface AssistantSnapshot {
  /** The widget state. */
  readonly state: AssistantClientState;

  /** The transport's status. */
  readonly transport: TransportStatus;

  /** The thread connected to; `null` before the server names a new one. */
  readonly threadId: string | null;

  /** The run going on, if any. */
  readonly runId: string | undefined;

  /** The decisions waiting for the person, newest last. */
  readonly decisions: readonly DecisionRequest[];

  /** The last refusal, until the next send. */
  readonly refusal: AssistantRefusal | undefined;
}

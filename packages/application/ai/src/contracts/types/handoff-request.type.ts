/**
 * Stackra file contract:
 * Purpose: `HandoffRequest`, what the assistant server hands a person's thread to a human with: the thread, the person,
 *          the scope node and the reason (the topic's intent key).
 * Boundary: a type only. Ids and a key only: the human team reads the thread through its own permitted tools, never
 *           from text carried here.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28: `HandoffTarget`); ADR 0100 (decision 9).
 */

/** One hand-off of a thread to a human. */
export interface HandoffRequest {
  /** The thread (conversation) handed over. */
  readonly threadId: string;

  /** The person whose thread it is. */
  readonly principalId: string;

  /** The scope node the person acts in; absent for a platform caller. */
  readonly scopeId?: string | undefined;

  /** Why: the topic's intent key from `persona.topics.handoff`. */
  readonly reason: string;
}

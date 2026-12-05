/**
 * Stackra file contract:
 * Purpose: `ThreadHub`, what `createThreadHub` returns: `publish` (store, then broadcast) and `listen` to a thread in
 *          one process.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 12).
 */
import type { ThreadEntry } from "#contracts/types/thread-entry.type";
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";

/** Store-then-broadcast over one process's connections. */
export interface ThreadHub {
  /** Stores `entry` as the thread's next message, then delivers it to the thread's listeners; resolves with it. */
  readonly publish: (threadId: string, entry: ThreadEntry) => Promise<AssistantEnvelope>;

  /** Hears every message published to the thread from now on; returns the unsubscribe. */
  readonly listen: (threadId: string, listener: (message: AssistantEnvelope) => void) => () => void;
}

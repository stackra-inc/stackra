/**
 * Stackra file contract:
 * Purpose: the `ThreadStore` port: the assistant server's envelope log, one per thread. It gives each `chunk` and
 *          `state` message its thread-wide `seq` as it stores it (store, then broadcast), replays every stored message
 *          after a `seq` for a resuming client, and says when that `seq` is older than what it still keeps
 *          (`replay_gone`, close code 4410), so the client reloads the thread from its history instead.
 * Boundary: an abstract class that is its own token, keyed `ai.ThreadStore`. A thread is a conversation: its id is
 *           the `ConversationStore` conversation id, so erasing a person's conversations erases their threads too.
 *           The memory driver in `.` keeps a bounded window per thread in one process; `./node` keeps the window in
 *           the process and the durable truth in the ADR 0100 tables (the history comes from the conversation); the
 *           `./edge` store keeps it in a Durable Object. The log never outlives its conversation, and it is not the
 *           model's context: `AgentRuntime` reads the conversation, never this log.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12 and 28, the amendment of 2026-12-05, and the Consequences: the
 *                     server stores envelope messages per thread until the thread is closed or erased); ADR 0100
 *                     (decision 9: text lives only in conversations, so a durable store keeps no chunk text).
 */
import { Port } from "@stackra/contracts";

import type { ThreadEntry } from "#contracts/types/thread-entry.type";
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";

/**
 * Stores each thread's sequenced envelope messages.
 *
 * @example
 * const sent = await threads.append(threadId, { type: "chunk", runId, chunk });
 * const replay = await threads.after(threadId, hello.after ?? 0); // undefined: close with 4410
 */
export abstract class ThreadStore extends Port {
  /** Type-only port key, so `DriverName<ThreadStore>` narrows to this port's drivers. */
  declare readonly "~key": "ai.ThreadStore";

  /**
   * Stores `entry` as the thread's next message and returns it with its `seq` (the last one plus one, the first
   * being 1). Atomic per thread: two appends never get the same `seq`.
   */
  abstract append(threadId: string, entry: ThreadEntry): Promise<AssistantEnvelope>;

  /**
   * Every stored message of the thread with a `seq` greater than `after`, in order; `undefined` when messages after
   * `after` are no longer kept (the client's `after` is older than the window, or the store restarted below it).
   */
  abstract after(
    threadId: string,
    after: number,
  ): Promise<readonly AssistantEnvelope[] | undefined>;

  /** The thread's last `seq`, 0 when it has none. */
  abstract head(threadId: string): Promise<number>;

  /** Drops every stored message of the thread (a closed or erased thread). Idempotent. */
  abstract forget(threadId: string): Promise<void>;
}

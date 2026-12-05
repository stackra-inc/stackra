/**
 * Stackra file contract:
 * Purpose: `MemoryThreadStoreDriver`, the in-process `ThreadStore`: each thread's last `window` envelope messages in
 *          memory, numbered in order, for tests, local runs and a single-process server.
 * Boundary: one process only. A restart loses every message and every head, so a resuming client is told its `after`
 *           is gone and reloads the thread from its history (the conversation). Older messages than the window are
 *           dropped first; a resume from before them is gone too. The `./node` store builds on this one.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 12, and the Consequences).
 */
import { Driver } from "@stackra/container";

import { ThreadStore } from "#contracts/ports/thread-store.port";
import type { ThreadEntry } from "#contracts/types/thread-entry.type";
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";

/** How many messages a thread keeps. */
const DEFAULT_WINDOW = 2000;

/** How many threads the store keeps; the least recently used go first (a resume then reloads the history). */
const MAX_THREADS = 1000;

/** One thread's log. */
interface Log {
  /** The last `seq` given out. */
  head: number;

  /** The kept messages, oldest first. */
  readonly kept: AssistantEnvelope[];
}

/**
 * Keeps each thread's recent envelope messages in memory.
 *
 * @example
 * const threads = new MemoryThreadStoreDriver();
 * const { seq } = await threads.append("cnv_1", { type: "state", state });
 */
export class MemoryThreadStoreDriver extends Driver(ThreadStore) {
  /** The most messages one thread keeps; a subclass may narrow it. */
  protected readonly window: number = DEFAULT_WINDOW;

  /** The most threads the store keeps; a subclass may narrow it. */
  protected readonly threadCap: number = MAX_THREADS;

  /** The logs by thread id, least recently used first. */
  private readonly logs = new Map<string, Log>();

  /** Implements `ThreadStore.append`, documented there. */
  async append(threadId: string, entry: ThreadEntry): Promise<AssistantEnvelope> {
    const log = this.logOf(threadId);
    log.head += 1;
    const message = { ...entry, seq: log.head } as AssistantEnvelope;
    log.kept.push(message);
    if (log.kept.length > this.window) log.kept.splice(0, log.kept.length - this.window);
    return message;
  }

  /** Implements `ThreadStore.after`, documented there. */
  async after(threadId: string, after: number): Promise<readonly AssistantEnvelope[] | undefined> {
    const log = this.logs.get(threadId);
    const head = log?.head ?? 0;
    // A client ahead of the head saw messages this store no longer knows of (a restart): its gate would drop ours.
    if (after > head) return undefined;
    if (log === undefined || after === head) return [];
    const oldest = log.kept[0]?.seq ?? head + 1;
    if (after + 1 < oldest) return undefined;
    return log.kept.filter((message) => message.seq > after);
  }

  /** Implements `ThreadStore.head`, documented there. */
  async head(threadId: string): Promise<number> {
    return this.logs.get(threadId)?.head ?? 0;
  }

  /** Implements `ThreadStore.forget`, documented there. */
  async forget(threadId: string): Promise<void> {
    this.logs.delete(threadId);
  }

  /** The thread's log, created empty on first use. */
  private logOf(threadId: string): Log {
    const log = this.logs.get(threadId) ?? { head: 0, kept: [] };
    this.logs.delete(threadId);
    this.logs.set(threadId, log);
    while (this.logs.size > this.threadCap)
      this.logs.delete(this.logs.keys().next().value as string);
    return log;
  }
}

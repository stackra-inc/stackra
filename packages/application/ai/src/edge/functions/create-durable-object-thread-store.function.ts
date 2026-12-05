/**
 * Stackra file contract:
 * Purpose: `createDurableObjectThreadStore(storage, window)`, the edge `ThreadStore`: each thread's envelope log in a Durable Object's
 *          storage, so a socket that drops resumes after its last `seq` from any Worker, and a restart of the object
 *          loses nothing: the head and the last `window` messages are stored, numbered in order, and a resume from
 *          before the window is gone (4410, the client reloads the history).
 * Boundary: built by the Durable Object itself over `ThreadStorage` (its `ctx.storage`), not bound in a container (its
 *           storage is the object's own), with no Workers import. Keys are
 *           `h:<thread>` (the head) and `f:<thread>:<seq, 15 digits>` (one message), so a prefix list replays in
 *           order. The head and the message are written in one `put`, so a reader never sees one without the other.
 *           The edge store keeps chunk text in the object's storage for as long as the window holds it; `forget`
 *           drops it with the thread (erasure, ADR 0189).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12 and 14, and the Consequences); ADR 0189 (decision 2).
 */
import { ThreadStore } from "#contracts/ports/thread-store.port";
import type { ThreadEntry } from "#contracts/types/thread-entry.type";
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";
import type { ThreadStorage } from "#edge/types/thread-storage.type";

/** How many messages a thread keeps when the caller names no window. */
const DEFAULT_WINDOW = 2000;

/** The head key of a thread. */
const headKey = (threadId: string): string => `h:${threadId}`;

/** The key prefix of a thread's messages. */
const framePrefix = (threadId: string): string => `f:${threadId}:`;

/** The key of one message. */
const frameKey = (threadId: string, seq: number): string =>
  `${framePrefix(threadId)}${String(seq).padStart(15, "0")}`;

/** What the edge store is built over: a class of declared fields, so its constructor takes a class token. */
abstract class DurableThreadOptions {
  /** The Durable Object's storage (`ctx.storage`). */
  declare readonly storage: ThreadStorage;

  /** The most messages one thread keeps. */
  declare readonly window: number;
}

/** The edge store over one object's storage. */
class DurableObjectThreadStore extends ThreadStore {
  /** The object's storage. */
  private readonly storage: ThreadStorage;

  /** The most messages one thread keeps. */
  private readonly window: number;

  /**
   * @param options - the object's storage and the window.
   */
  constructor(options: DurableThreadOptions) {
    super();
    this.storage = options.storage;
    this.window = options.window;
  }

  /** Implements `ThreadStore.append`, documented there. */
  async append(threadId: string, entry: ThreadEntry): Promise<AssistantEnvelope> {
    const seq = (await this.head(threadId)) + 1;
    const message = { ...entry, seq } as AssistantEnvelope;
    await this.storage.put<unknown>({
      [headKey(threadId)]: seq,
      [frameKey(threadId, seq)]: message,
    });
    if (seq > this.window) await this.storage.delete([frameKey(threadId, seq - this.window)]);
    return message;
  }

  /** Implements `ThreadStore.after`, documented there. */
  async after(threadId: string, after: number): Promise<readonly AssistantEnvelope[] | undefined> {
    const head = await this.head(threadId);
    if (after > head) return undefined;
    if (after === head) return [];
    const oldest = Math.max(1, head - this.window + 1);
    if (after + 1 < oldest) return undefined;
    const found = await this.storage.list<AssistantEnvelope>({
      prefix: framePrefix(threadId),
      start: frameKey(threadId, after + 1),
    });
    return [...found.values()];
  }

  /** Implements `ThreadStore.head`, documented there. */
  async head(threadId: string): Promise<number> {
    return (await this.storage.get<number>(headKey(threadId))) ?? 0;
  }

  /** Implements `ThreadStore.forget`, documented there. */
  async forget(threadId: string): Promise<void> {
    const frames = await this.storage.list<unknown>({ prefix: framePrefix(threadId) });
    await this.storage.delete([headKey(threadId), ...frames.keys()]);
  }
}

/**
 * A `ThreadStore` over a Durable Object's storage.
 *
 * @throws RangeError when `window` is not a positive integer.
 * @example
 * export class AssistantThread extends DurableObject {
 *   threads = createDurableObjectThreadStore(this.ctx.storage);
 * }
 */
export function createDurableObjectThreadStore(
  storage: ThreadStorage,
  window: number = DEFAULT_WINDOW,
): ThreadStore {
  if (!Number.isInteger(window) || window < 1)
    throw new RangeError("createDurableObjectThreadStore: window must be a positive integer");
  return new DurableObjectThreadStore({ storage, window });
}

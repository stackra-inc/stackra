/**
 * Stackra file contract:
 * Purpose: `createThreadHub(threads)`, store-then-broadcast for the assistant's threads in one process: `publish`
 *          appends an entry to the `ThreadStore` (which numbers it) and only then hands the numbered message to every
 *          listener of that thread, in `seq` order; `listen` subscribes a connection to a thread.
 * Boundary: appends to one thread run one after another (a promise chain per thread), so the broadcast order is the
 *           `seq` order even when two runs publish at once. Listeners are this process's connections; another process
 *           learns of a thread's messages through its own replay (`ThreadStore.after`), which is why a thread lives on
 *           one server at a time (the `./edge` Durable Object gives that by design).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 12, and the Consequences).
 */
import type { ThreadStore } from "#contracts/ports/thread-store.port";
import type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";
import type { ThreadHub } from "#server/types/thread-hub.type";

/**
 * A hub over `threads`.
 *
 * @example
 * const hub = createThreadHub(threads);
 * const stop = hub.listen(threadId, (message) => socket.send(JSON.stringify(message)));
 * await hub.publish(threadId, { type: "chunk", runId, chunk });
 */
export function createThreadHub(threads: ThreadStore): ThreadHub {
  const listeners = new Map<string, Set<(message: AssistantEnvelope) => void>>();
  const tails = new Map<string, Promise<unknown>>();
  return {
    publish(threadId, entry) {
      const previous = tails.get(threadId) ?? Promise.resolve();
      const next = previous
        .catch(() => undefined)
        .then(async () => {
          const message = await threads.append(threadId, entry);
          for (const listener of listeners.get(threadId) ?? []) listener(message);
          return message;
        });
      tails.set(threadId, next);
      // Drop the chain's head once it settles, so an idle thread holds nothing.
      void next.then(
        () => tails.get(threadId) === next && tails.delete(threadId),
        () => tails.get(threadId) === next && tails.delete(threadId),
      );
      return next;
    },
    listen(threadId, listener) {
      let set = listeners.get(threadId);
      if (set === undefined) {
        set = new Set();
        listeners.set(threadId, set);
      }
      set.add(listener);
      return () => {
        set.delete(listener);
        if (set.size === 0) listeners.delete(threadId);
      };
    },
  };
}

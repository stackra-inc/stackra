/**
 * Stackra file contract:
 * Purpose: `pressedTokensOf(client)`, the one shared store of the decision tokens the person pressed on this client:
 *          which cards wait for the server, kept by token, so a decisions list that remounts (the panel closed and
 *          opened, a layout change) still shows a pressed card as pending.
 * Boundary: one store per client (a `WeakMap`, gone with the client). It frees a token only when a `write_failed`,
 *           `rate_limited` or `busy` refusal names it, and frees every token when the thread starts over, the same rule
 *           as the client's own pressed set. The snapshot is a new frozen set on each change, for
 *           `useSyncExternalStore`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24, amendment of 2026-12-05); the assistant kit re-review (L-R2).
 */
import type { AssistantClient } from "@stackra/ai/client";

import { PRESS_RELEASES } from "#core/constants/press-releases.constant";

/** Each client's store. */
const STORES = new WeakMap<AssistantClient, ReturnType<typeof createStore>>();

/** A store of pressed tokens over `client`'s refusals and resets. */
function createStore(client: AssistantClient) {
  let tokens: ReadonlySet<string> = Object.freeze(new Set<string>());
  const listeners = new Set<() => void>();
  const write = (next: ReadonlySet<string>) => {
    tokens = Object.freeze(next);
    for (const listener of listeners) listener();
  };
  client.onRefusal((code, ref) => {
    if (ref === undefined || !PRESS_RELEASES.has(code) || !tokens.has(ref)) return;
    const next = new Set(tokens);
    next.delete(ref);
    write(next);
  });
  client.onReset(() => write(new Set()));
  return {
    /** The pressed tokens now. */
    snapshot: (): ReadonlySet<string> => tokens,
    /** Marks a token pressed. */
    press: (token: string) => write(new Set([...tokens, token])),
    /** Hears each change; returns the unsubscribe. */
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/**
 * The pressed-token store of `client`, made on first use.
 *
 * @example
 * const store = pressedTokensOf(client);
 * const pressed = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
 */
export function pressedTokensOf(client: AssistantClient): ReturnType<typeof createStore> {
  let store = STORES.get(client);
  if (store === undefined) {
    store = createStore(client);
    STORES.set(client, store);
  }
  return store;
}

/**
 * Stackra file contract:
 * Purpose: `openSocketPair()`, a fresh Workers `WebSocketPair` as @stackra/realtime uses it: the client end that goes
 *          back in the 101 answer, and the server end the room object (or a refusal) accepts.
 * Boundary: reads the Workers runtime global `WebSocketPair`, so it runs in a Worker only; tests mock this file. No
 *           Cloudflare type package is imported.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import type { HibernatableWebSocket } from "#worker/types/hibernatable-web-socket.type";

/** The Workers `WebSocketPair` constructor, as this package reads it. */
type WebSocketPairConstructor = new () => { readonly 0: unknown; readonly 1: unknown };

/**
 * A fresh pair: `client` goes back in the 101 answer, `server` is accepted here.
 *
 * @throws TypeError outside the Workers runtime, which alone has `WebSocketPair`.
 * @example
 * const { client, server } = openSocketPair();
 */
export function openSocketPair(): {
  readonly client: unknown;
  readonly server: HibernatableWebSocket;
} {
  const Pair = Reflect.get(globalThis, "WebSocketPair") as WebSocketPairConstructor | undefined;
  if (typeof Pair !== "function")
    throw new TypeError(
      "WebSocketPair is a Workers runtime global; @stackra/realtime/worker runs in a Worker",
    );
  const pair = new Pair();
  return { client: pair[0], server: pair[1] as HibernatableWebSocket };
}

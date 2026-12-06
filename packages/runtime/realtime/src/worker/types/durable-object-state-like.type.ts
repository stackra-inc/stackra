/**
 * Stackra file contract:
 * Purpose: `DurableObjectStateLike`, the Durable Object state `RealtimeRoomObject` uses: the hibernation WebSocket API
 *          (`acceptWebSocket` with tags, `getWebSockets` by tag) and the transactional storage with its alarm.
 * Boundary: a structural subset of the Workers `DurableObjectState`, so no Cloudflare type package is needed and a
 *           test can pass an in-memory fake (ADR 0542 decision 5).
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */
import type { DurableObjectStorageLike } from "#worker/types/durable-object-storage-like.type";
import type { HibernatableWebSocket } from "#worker/types/hibernatable-web-socket.type";

/** The state the runtime hands a Durable Object. */
export interface DurableObjectStateLike {
  /** Accepts `socket` with the hibernation API, under `tags`. */
  acceptWebSocket: (socket: HibernatableWebSocket, tags?: string[]) => void;

  /** The accepted sockets, all or those under `tag`. */
  getWebSockets: (tag?: string) => HibernatableWebSocket[];

  /** The object's storage. */
  readonly storage: DurableObjectStorageLike;
}

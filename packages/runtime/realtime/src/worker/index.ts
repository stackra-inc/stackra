/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./worker` entry of @stackra/realtime (ADR 0542): the Durable Object realtime driver,
 *          the `hmac` token seal, the `RealtimeRoomObject` class and the WebSocket upgrade hook, until `stackra gen`
 *          writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Runs in a Worker only: it reads `cloudflare:workers` and the
 *           `WebSocketPair` global, and the token seal uses `node:crypto` from the `nodejs_compat` set. Imports `.` and
 *           `./contracts` through their aliases; neither imports it. The structural binding types are exported for a
 *           host's own tests.
 * Runtime: worker
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note (`./worker` entry); ADR 0542.
 */
export { DurableObjectRealtimeDriver } from "#worker/drivers/durable-object-realtime.driver";
export { HmacRealtimeTokenSealDriver } from "#worker/drivers/hmac-realtime-token-seal.driver";
export { routeRealtimeUpgrade } from "#worker/functions/route-realtime-upgrade.function";
export { RealtimeRoomObject } from "#worker/objects/realtime-room.object";
export type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";
export type { DurableObjectStateLike } from "#worker/types/durable-object-state-like.type";
export type { DurableObjectStorageLike } from "#worker/types/durable-object-storage-like.type";
export type { DurableObjectStubLike } from "#worker/types/durable-object-stub-like.type";
export type { HibernatableWebSocket } from "#worker/types/hibernatable-web-socket.type";

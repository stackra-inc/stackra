/**
 * Stackra file contract:
 * Purpose: `routeRealtimeUpgrade`, the WebSocket upgrade hook of a Workers service: for a request to the realtime path
 *          with `Upgrade: websocket`, verifies the subscribe token with `RealtimeHub`'s rules and forwards the request
 *          to the `RealtimeRoomObject` of its channel; answers `undefined` for any other request so the route table
 *          serves it.
 * Boundary: the request guards have run before it (the Workers runtime calls it after them). A bad token is answered
 *           with the engine target's refusal envelope, never forwarded. Structurally a `WorkerUpgradeHandler` of
 *           @stackra/app/worker.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0346.
 */
import type { Container } from "@stackra/container";

/**
 * The upgrade answer of `request`, or `undefined` when it is not a realtime upgrade.
 *
 * @throws Error always, until lane `realtime` (STA-3397) fills it.
 * @example
 * // .stackra/entry/worker.ts
 * upgrade: routeRealtimeUpgrade
 */
export function routeRealtimeUpgrade(
  _request: Request,
  _container: Container,
): Promise<Response | undefined> {
  throw new Error("not implemented in contract: routeRealtimeUpgrade (STA-3397, lane realtime)");
}

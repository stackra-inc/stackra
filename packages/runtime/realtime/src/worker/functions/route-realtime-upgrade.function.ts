/**
 * Stackra file contract:
 * Purpose: `routeRealtimeUpgrade`, the WebSocket upgrade hook of a Workers service: for a request with
 *          `Upgrade: websocket` to `realtime.durableObject.path` (refresh channels) or to that path plus `/room`
 *          (document rooms, `REALTIME_ROOM_PATH` with the default path), it opens the `token` query parameter with the
 *          `RealtimeTokenSeal` driver, checks its kind and expiry, and forwards the upgrade with a `RoomAdmission` to
 *          the `RealtimeRoomObject` that serves it: a channel subscriber's tenant object (or its principal's without a
 *          tenant), or the document room's object. A subscriber in a tenant object is then registered with its
 *          principal's object, so a broadcast on the principal's own channel reaches it. Any other request answers
 *          `undefined`, so the route table serves it.
 * Boundary: the request guards have run before it (the Workers runtime calls it after them). The token is the
 *           credential, as on the engine: a token that does not open, is of the other kind or has expired is answered
 *           with the engine target's refusal for a socket, an accepted socket closed with 4401 `unauthorised`, and is
 *           never forwarded. The room object redeems the token id once and enforces the room caps. A client copy of the
 *           internal admission header is dropped. The registration with the principal's object is best effort: on a
 *           failure the subscriber still hears its tenant's channels, the failure is logged, and its next connect
 *           registers again. Server-sent events are not served on Workers: a plain GET of these paths answers
 *           `undefined`. Structurally a `WorkerUpgradeHandler` of @stackra/app/worker; no Cloudflare type is imported.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0225 (decision 1); ADR 0346 (decisions 1 and 3).
 */
import type { Container } from "@stackra/container";
import { Logger } from "@stackra/contracts";

import { RealtimeConfig } from "#config/realtime.config";
import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import type { RealtimeTokenClaims } from "#contracts/types/realtime-token-claims.type";
import { REALTIME_CLOSE } from "#core/constants/realtime-close.constant";
import { ROOM_OBJECT_PROTOCOL as P } from "#worker/constants/room-object-protocol.constant";
import { roomNamespace } from "#worker/functions/room-namespace.function";
import { memberRoomOf } from "#worker/functions/member-room-of.function";
import { subscriberRoomOf } from "#worker/functions/subscriber-room-of.function";
import { roomPost } from "#worker/functions/room-post.function";
import { openSocketPair } from "#worker/functions/open-socket-pair.function";
import { upgradeResponse } from "#worker/functions/upgrade-response.function";
import type { RoomAdmission } from "#worker/types/room-admission.type";

/** The suffix of the document room path under the realtime path (`/realtime` → `/realtime/room`). */
const ROOM_SUFFIX = "/room";

/** The object `claims` joins. */
function roomOf(claims: RealtimeTokenClaims): string {
  return claims.kind === "room"
    ? memberRoomOf(claims.session, claims.document)
    : subscriberRoomOf(claims.session);
}

/** A 101 whose socket is accepted and closed at once with 4401, the engine's answer to a bad token. */
function unauthorised(): Response {
  const { client, server } = openSocketPair();
  server.accept?.();
  server.close(REALTIME_CLOSE.unauthorised.code, REALTIME_CLOSE.unauthorised.reason);
  return upgradeResponse(client);
}

/**
 * The upgrade answer of `request`, or `undefined` when it is not a realtime upgrade.
 *
 * @param container - the request's container: `RealtimeConfig`, the `RealtimeTokenSeal` driver and the `Logger`.
 * @throws TypeError when `realtime.durableObject.binding` names no Durable Object namespace.
 * @example
 * // .stackra/entry/worker.ts
 * upgrade: routeRealtimeUpgrade
 */
export async function routeRealtimeUpgrade(
  request: Request,
  container: Container,
): Promise<Response | undefined> {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return undefined;
  const config = container.get(RealtimeConfig);
  const url = new URL(request.url);
  const base = config.durableObject.path;
  const kind =
    url.pathname === base
      ? "channel"
      : url.pathname === `${base}${ROOM_SUFFIX}`
        ? "room"
        : undefined;
  if (kind === undefined) return undefined;
  const claims = container.get(RealtimeTokenSeal).open(url.searchParams.get("token") ?? "");
  if (claims === undefined || claims.kind !== kind || claims.expiresAt <= Date.now())
    return unauthorised();
  const room = roomOf(claims);
  const { maxMembers, maxMessageBytes, maxMessagesPerSecond, idleCloseSeconds } = config.rooms;
  const admission: RoomAdmission = {
    claims,
    room,
    caps: { maxMembers, maxMessageBytes, maxMessagesPerSecond, idleCloseSeconds },
  };
  const headers = new Headers(request.headers);
  // Percent-encoded: a header value is Latin-1 only, and a session may carry other characters.
  headers.set(P.admissionHeader, encodeURIComponent(JSON.stringify(admission)));
  const rooms = roomNamespace(config.durableObject.binding);
  const answer = await rooms
    .get(rooms.idFromName(room))
    .fetch(new Request(`${P.origin}${P.connect}`, { method: "GET", headers }));
  const joined = answer.headers.get(P.joinedHeader) === "1";
  if (claims.kind === "channel" && claims.session.scopeId !== undefined && joined) {
    const principal = `principal.${claims.session.principalId}`;
    try {
      const registered = await rooms
        .get(rooms.idFromName(principal))
        .fetch(roomPost(P.register, { room }));
      if (!registered.ok) throw new Error(`answered ${registered.status}`);
    } catch (error) {
      if (container.has(Logger))
        container
          .get(Logger)
          .warn("realtime.durable_object.register_failed", { room, cause: error });
    }
  }
  return answer;
}

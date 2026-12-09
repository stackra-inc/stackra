/**
 * Stackra file contract:
 * Purpose: `RealtimeRoomObject`, the Durable Object class of one realtime audience or collaboration room on Workers.
 *          An audience object (`tenant.<id>` or `principal.<id>`) holds the refresh channel subscribers of that tenant
 *          (or of a principal without a tenant) and delivers each broadcast posted to it to the subscribers whose
 *          session may receive it (`mayReceive`, the hub's rule). A room object (`room:<scope>:<document>`) holds the
 *          members of one document's room and speaks the room protocol of `RealtimeRooms`: a stamped `welcome`,
 *          relayed `presence`, `awareness` and `update` frames, `refused` for a viewer's update, `left` when a member
 *          goes, and the `realtime.rooms` caps with the engine target's close codes (`REALTIME_CLOSE`).
 * Boundary: the generated Workers entry re-exports it and Runway binds it when config selects the `durable_object`
 *           realtime driver (gen's `WORKER_DURABLE_OBJECT_CLASSES`). It is reached only through the Worker's own
 *           binding: `routeRealtimeUpgrade` verifies the token's seal and expiry and forwards the upgrade with a
 *           `RoomAdmission`; this object redeems the token id once (in its transactional storage, so two connects with
 *           one token cannot both pass) and accepts the socket with the hibernation API under a kind tag and a
 *           principal tag. Everything a socket needs after hibernation is in its attachment, and a subscriber's
 *           session in storage, so presence, rate windows and expiries survive an eviction. No timer keeps the object
 *           awake: token expiry and idle close run from one alarm, which also sweeps redeemed token ids and orphaned
 *           sessions. A connect only moves the alarm earlier for its own deadlines (constant work, whatever the number
 *           of sockets); the alarm handler recomputes the next deadline over everything. Storage deletes go in batches
 *           of at most 128 keys, workerd's limit. A principal's registrations carry a generation from a counter in
 *           storage, so an unregister for a broadcast already in flight keeps a room that registered again meanwhile.
 *           It holds no container: the caps come with each admission. A member's edit right is fixed for the token's
 *           lifetime (a sealed token cannot carry `recheckEdit`); the server-sent-events fallback and `publishFrom` are
 *           engine-only. Payloads are relayed, never stored or read.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0346 (decisions 1 and 3 to 6); ADR 0225 (decision 1).
 */
import type { Realm } from "@stackra/contracts";
import { ForbiddenError } from "@stackra/errors";

import type { RealtimeBroadcast } from "#contracts/types/realtime-broadcast.type";
import type { RealtimeSession } from "#contracts/types/realtime-session.type";
import type { RoomFrame } from "#contracts/types/room-frame.type";
import { REALTIME_CLOSE } from "#core/constants/realtime-close.constant";
import { isRealtimeTokenClaims } from "#core/functions/is-realtime-token-claims.function";
import { isRoomPublish } from "#core/functions/is-room-publish.function";
import { mayReceive } from "#core/functions/may-receive.function";
import { meterRoomMessage } from "#core/functions/meter-room-message.function";
import { ROOM_OBJECT_PROTOCOL as P } from "#worker/constants/room-object-protocol.constant";
import { openSocketPair } from "#worker/functions/open-socket-pair.function";
import { upgradeResponse } from "#worker/functions/upgrade-response.function";
import type { DurableObjectStateLike } from "#worker/types/durable-object-state-like.type";
import type { HibernatableWebSocket } from "#worker/types/hibernatable-web-socket.type";
import type { ChannelAttachment } from "#worker/types/channel-attachment.type";
import type { MemberAttachment } from "#worker/types/member-attachment.type";
import type { RoomAdmission } from "#worker/types/room-admission.type";
import type { RoomAttachment } from "#worker/types/room-attachment.type";
import type { RoomBroadcastAnswer } from "#worker/types/room-broadcast-answer.type";

/** `WebSocket.readyState` of a socket that is closing or closed. */
const CLOSING = 2;

/** The refusal code a viewer's update gets, the engine's `ForbiddenError` code. */
const FORBIDDEN_CODE = ForbiddenError.create().code;

/** A JSON answer with `status`. */
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Whether `value` is a well-formed admission. */
function isAdmission(value: unknown): value is RoomAdmission {
  if (typeof value !== "object" || value === null) return false;
  const { claims, room, caps } = value as Record<string, unknown>;
  if (!isRealtimeTokenClaims(claims) || typeof room !== "string" || room === "") return false;
  if (typeof caps !== "object" || caps === null) return false;
  const limits = caps as Record<string, unknown>;
  return ["maxMembers", "maxMessageBytes", "maxMessagesPerSecond", "idleCloseSeconds"].every(
    (field) => typeof limits[field] === "number" && (limits[field] as number) >= 1,
  );
}

/** Whether `value` is a posted broadcast: the broadcast, the realms allowed on tenant channels, maybe a principal. */
function isBroadcastBody(
  value: unknown,
): value is { broadcast: RealtimeBroadcast; realms: Realm[]; principalId?: string } {
  if (typeof value !== "object" || value === null) return false;
  const { broadcast, realms, principalId } = value as Record<string, unknown>;
  if (typeof broadcast !== "object" || broadcast === null) return false;
  const { message, permission, scopePath } = broadcast as Record<string, unknown>;
  return (
    typeof permission === "string" &&
    (scopePath === undefined || typeof scopePath === "string") &&
    typeof message === "object" &&
    message !== null &&
    typeof (message as Record<string, unknown>)["channel"] === "string" &&
    Array.isArray(realms) &&
    (principalId === undefined || typeof principalId === "string")
  );
}

/**
 * One realtime audience or room.
 *
 * @example
 * // .stackra/entry/worker.ts
 * export { RealtimeRoomObject } from "@stackra/realtime/worker";
 */
export class RealtimeRoomObject {
  /** The runtime's object state (sockets, storage and alarm). */
  protected readonly state: DurableObjectStateLike;

  /** Subscribers' sessions by peer id, read from storage once per wake. */
  private sessions: Map<string, RealtimeSession> | undefined;

  /**
   * @param state - the runtime's object state.
   * @param _env - the Worker's bindings (unused: the caps come with each admission).
   */
  constructor(state: unknown, _env: unknown) {
    this.state = state as DurableObjectStateLike;
  }

  /**
   * Answers an internal request: a connect upgrade, a broadcast, or a principal object's register and unregister.
   *
   * @returns 101 for an accepted or refused connect (a refusal closes the socket with its code); 200 with JSON for
   *          the others; 400 for a malformed body; 404 for any other path; 426 for a connect without an upgrade.
   */
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === P.connect) return this.connect(request);
    if (request.method !== "POST") return new Response(null, { status: 404 });
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return new Response(null, { status: 400 });
    }
    if (pathname === P.broadcast) {
      if (!isBroadcastBody(body)) return new Response(null, { status: 400 });
      return json(await this.broadcast(body.broadcast, body.realms, body.principalId));
    }
    if (pathname === P.register) {
      const room = (body as { room?: unknown } | null)?.room;
      if (typeof room !== "string" || room === "") return new Response(null, { status: 400 });
      // A fresh generation, so an unregister decided before this registration cannot remove it (see `unregister`).
      // Storage calls hold the input gate, so two registrations never take one generation.
      const { storage } = this.state;
      const generation = (await this.generation()) + 1;
      await storage.put(P.generationKey, generation);
      await storage.put(`${P.roomPrefix}${room}`, generation);
      return json({ registered: room });
    }
    if (pathname === P.unregister) {
      const { rooms, generation } = (body ?? {}) as { rooms?: unknown; generation?: unknown };
      if (
        !Array.isArray(rooms) ||
        !rooms.every((room) => typeof room === "string") ||
        typeof generation !== "number"
      )
        return new Response(null, { status: 400 });
      return json({ unregistered: await this.unregister(rooms as string[], generation) });
    }
    return new Response(null, { status: 404 });
  }

  /**
   * Handles one message from a socket, woken from hibernation if need be. A channel subscriber's messages and any
   * malformed member message are ignored; a member's well-formed message is metered, checked and relayed.
   */
  async webSocketMessage(
    socket: HibernatableWebSocket,
    message: string | ArrayBuffer,
  ): Promise<void> {
    const attachment = attachmentOf(socket);
    if (attachment?.kind !== "room" || attachment.left === true) return;
    if (typeof message !== "string") return;
    let decoded: unknown;
    try {
      decoded = JSON.parse(message);
    } catch {
      return;
    }
    if (!isRoomPublish(decoded)) return;
    const now = Date.now();
    if (attachment.expiresAt <= now) {
      this.drop(socket, attachment, REALTIME_CLOSE.tokenExpired);
      return;
    }
    const metered = meterRoomMessage(attachment, attachment, decoded.data, now);
    if (!metered.withinCaps) {
      this.drop(socket, attachment, REALTIME_CLOSE.limit);
      return;
    }
    if (decoded.t === "update" && !attachment.mayEdit) {
      // As on the engine: the message counts against the rate, does not touch the idle timer, and is refused.
      socket.serializeAttachment({ ...attachment, ...metered.meter });
      socket.send(JSON.stringify({ t: "refused", code: FORBIDDEN_CODE } satisfies RoomFrame));
      return;
    }
    socket.serializeAttachment({ ...attachment, ...metered.meter, lastSeen: now });
    this.relay({ t: decoded.t, from: attachment.self, data: decoded.data }, socket);
  }

  /** Forgets a socket its far side closed and tells the room. */
  async webSocketClose(
    socket: HibernatableWebSocket,
    code: number,
    reason: string,
    _clean: boolean,
  ): Promise<void> {
    await this.leave(socket);
    try {
      // The runtime may already have answered the close; a reserved code (1005, 1006) cannot be echoed.
      socket.close(code === 1000 || (code >= 3000 && code <= 4999) ? code : 1000, reason);
    } catch {
      // Already closed.
    }
  }

  /** Forgets a socket that failed, as a close. */
  async webSocketError(socket: HibernatableWebSocket, _error: unknown): Promise<void> {
    await this.leave(socket);
  }

  /**
   * Closes expired and idle sockets, sweeps redeemed token ids and orphaned sessions, and sets the next alarm to the
   * earliest deadline left. Idempotent, as an alarm the runtime retries must be.
   */
  async alarm(): Promise<void> {
    const now = Date.now();
    const live = new Set<string>();
    let next = Number.POSITIVE_INFINITY;
    for (const socket of this.open()) {
      const attachment = attachmentOf(socket);
      if (attachment === undefined) continue;
      if (attachment.expiresAt <= now) {
        this.drop(socket, attachment, REALTIME_CLOSE.tokenExpired);
        continue;
      }
      if (attachment.kind === "room" && attachment.lastSeen + attachment.idleMs <= now) {
        this.drop(socket, attachment, REALTIME_CLOSE.idle);
        continue;
      }
      next = Math.min(next, deadlineOf(attachment));
      if (attachment.kind === "channel") live.add(attachment.peerId);
    }
    const { storage } = this.state;
    const tokens = await storage.list({ prefix: P.tokenPrefix });
    const spent: string[] = [];
    for (const [key, expiresAt] of tokens) {
      if ((expiresAt as number) <= now) spent.push(key);
      else next = Math.min(next, expiresAt as number);
    }
    const sessions = await storage.list({ prefix: P.sessionPrefix });
    const orphans = [...sessions.keys()].filter(
      (key) => !live.has(key.slice(P.sessionPrefix.length)),
    );
    await this.deleteKeys([...spent, ...orphans]);
    for (const key of orphans) this.sessions?.delete(key.slice(P.sessionPrefix.length));
    // The alarm that woke this handler is spent, so the next one is set whatever the runtime still reports.
    if (next !== Number.POSITIVE_INFINITY) await storage.setAlarm(next);
  }

  /** Redeems an admission's token and accepts its socket, or accepts and closes it with the refusal's code. */
  private async connect(request: Request): Promise<Response> {
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket")
      return new Response(null, { status: 426 });
    let admission: unknown;
    try {
      admission = JSON.parse(decodeURIComponent(request.headers.get(P.admissionHeader) ?? ""));
    } catch {
      return new Response(null, { status: 400 });
    }
    if (!isAdmission(admission)) return new Response(null, { status: 400 });
    const { claims, caps } = admission;
    const now = Date.now();
    if (claims.expiresAt <= now) return refused(REALTIME_CLOSE.unauthorised);
    const { storage } = this.state;
    const redeemed = `${P.tokenPrefix}${claims.id}`;
    // Storage calls hold the object's input gate, so a second connect with this token waits and finds it redeemed.
    if ((await storage.get(redeemed)) !== undefined) return refused(REALTIME_CLOSE.unauthorised);
    // Redeemed before the cap check, as the engine consumes a token a full room then refuses.
    await storage.put(redeemed, claims.expiresAt);
    if (claims.kind === "room" && this.members().length >= caps.maxMembers) {
      // The redeemed id is swept at its expiry.
      await this.schedule(claims.expiresAt);
      return refused(REALTIME_CLOSE.limit);
    }
    const { client, server } = openSocketPair();
    const tags = [
      claims.kind === "room" ? P.memberTag : P.channelTag,
      `${P.principalTag}${claims.session.principalId}`,
    ];
    this.state.acceptWebSocket(server, tags);
    if (claims.kind === "channel") {
      const peerId = crypto.randomUUID();
      const attachment: ChannelAttachment = {
        kind: "channel",
        peerId,
        principalId: claims.session.principalId,
        expiresAt: claims.expiresAt,
      };
      server.serializeAttachment(attachment);
      await storage.put(`${P.sessionPrefix}${peerId}`, claims.session);
      this.sessions?.set(peerId, claims.session);
    } else {
      const attachment: MemberAttachment = {
        kind: "room",
        self: { peerId: crypto.randomUUID(), principalId: claims.session.principalId },
        key: crypto.randomUUID(),
        mayEdit: claims.mayEdit,
        expiresAt: claims.expiresAt,
        lastSeen: now,
        windowStart: now,
        sent: 0,
        idleMs: caps.idleCloseSeconds * 1000,
        maxMessageBytes: caps.maxMessageBytes,
        maxMessagesPerSecond: caps.maxMessagesPerSecond,
      };
      server.serializeAttachment(attachment);
      server.send(
        JSON.stringify({
          t: "welcome",
          self: attachment.self,
          key: attachment.key,
        } satisfies RoomFrame),
      );
    }
    // The token id and the socket end together; a member may go idle first.
    await this.schedule(
      claims.kind === "room"
        ? Math.min(claims.expiresAt, now + caps.idleCloseSeconds * 1000)
        : claims.expiresAt,
    );
    return upgradeResponse(client, { [P.joinedHeader]: "1" });
  }

  /** Delivers `broadcast` to the subscribers that may receive it; reports presence and a principal's registrations. */
  private async broadcast(
    broadcast: RealtimeBroadcast,
    realms: readonly Realm[],
    principalId: string | undefined,
  ): Promise<RoomBroadcastAnswer> {
    const sessions = await this.loadSessions();
    const frame = JSON.stringify(broadcast.message);
    let reached = 0;
    let present = false;
    for (const socket of this.open(P.channelTag)) {
      const attachment = attachmentOf(socket);
      if (attachment?.kind !== "channel") continue;
      if (principalId !== undefined && attachment.principalId === principalId) present = true;
      const session = sessions.get(attachment.peerId);
      if (session === undefined || !mayReceive(session, broadcast, realms)) continue;
      try {
        socket.send(frame);
        reached += 1;
      } catch {
        // A dead connection must not stop the fan-out; it leaves and its client reconnects.
        await this.leave(socket);
      }
    }
    // Read with the list (no event runs between two storage calls), so a later registration has a newer generation.
    const generation = await this.generation();
    const registered = await this.state.storage.list({ prefix: P.roomPrefix });
    const rooms = [...registered.keys()].map((key) => key.slice(P.roomPrefix.length));
    return { reached, present, rooms, generation };
  }

  /** The generation of this object's latest registration; 0 before any. */
  private async generation(): Promise<number> {
    const value = await this.state.storage.get(P.generationKey);
    return typeof value === "number" ? value : 0;
  }

  /**
   * Forgets the registered `rooms` whose last registration is not newer than `generation`, the one the broadcast that
   * found them empty listed; a room that registered again since holds a new subscriber and stays.
   *
   * @returns how many registrations were forgotten.
   */
  private async unregister(rooms: readonly string[], generation: number): Promise<number> {
    const { storage } = this.state;
    const stale: string[] = [];
    for (const room of rooms) {
      const key = `${P.roomPrefix}${room}`;
      const registered = await storage.get(key);
      if (registered === undefined || (typeof registered === "number" && registered > generation))
        continue;
      stale.push(key);
    }
    await this.deleteKeys(stale);
    return stale.length;
  }

  /** Deletes `keys` in batches of at most `P.storageBatch`, workerd's limit for one `delete`. */
  private async deleteKeys(keys: readonly string[]): Promise<void> {
    for (let start = 0; start < keys.length; start += P.storageBatch)
      await this.state.storage.delete(keys.slice(start, start + P.storageBatch));
  }

  /** Removes `socket` once: a member's leaving is relayed as `left`; a subscriber's session is forgotten. */
  private async leave(socket: HibernatableWebSocket): Promise<void> {
    const attachment = attachmentOf(socket);
    if (attachment === undefined || attachment.left === true) return;
    try {
      socket.serializeAttachment({ ...attachment, left: true });
    } catch {
      // A closed socket keeps no attachment; it is out of `open()` anyway.
    }
    if (attachment.kind === "room") {
      this.relay({ t: "left", peer: attachment.self }, socket);
      return;
    }
    this.sessions?.delete(attachment.peerId);
    await this.state.storage.delete([`${P.sessionPrefix}${attachment.peerId}`]);
  }

  /** Removes `socket` and closes it with `close`. */
  private drop(
    socket: HibernatableWebSocket,
    attachment: RoomAttachment,
    close: { readonly code: number; readonly reason: string },
  ): void {
    socket.serializeAttachment({ ...attachment, left: true });
    if (attachment.kind === "room") this.relay({ t: "left", peer: attachment.self }, socket);
    else {
      this.sessions?.delete(attachment.peerId);
      // The alarm sweeps a session whose delete failed, so the failure is not raised here.
      void this.state.storage
        .delete([`${P.sessionPrefix}${attachment.peerId}`])
        .catch(() => undefined);
    }
    try {
      socket.close(close.code, close.reason);
    } catch {
      // The connection is already gone.
    }
  }

  /** Sends `frame` to every open member but `sender`; a member whose send throws leaves (announced), as on the engine. */
  private relay(frame: RoomFrame, sender: HibernatableWebSocket | undefined): void {
    const text = JSON.stringify(frame);
    for (const socket of this.members()) {
      if (socket === sender) continue;
      try {
        socket.send(text);
      } catch {
        // A member's leave only relays `left` (no storage), so nothing is left pending.
        void this.leave(socket);
      }
    }
  }

  /** The open member sockets that have not left. */
  private members(): HibernatableWebSocket[] {
    return this.open(P.memberTag);
  }

  /** The open sockets (all, or under `tag`) that have not left. */
  private open(tag?: string): HibernatableWebSocket[] {
    return this.state
      .getWebSockets(tag)
      .filter(
        (socket) =>
          (socket.readyState === undefined || socket.readyState < CLOSING) &&
          attachmentOf(socket)?.left !== true,
      );
  }

  /** The subscribers' sessions, read from storage on the first need after a wake. */
  private async loadSessions(): Promise<Map<string, RealtimeSession>> {
    if (this.sessions !== undefined) return this.sessions;
    const stored = await this.state.storage.list({ prefix: P.sessionPrefix });
    const sessions = new Map<string, RealtimeSession>();
    for (const [key, session] of stored)
      sessions.set(key.slice(P.sessionPrefix.length), session as RealtimeSession);
    this.sessions = sessions;
    return sessions;
  }

  /**
   * Moves the alarm to `deadline` when that is sooner than the one set. Every other deadline is already covered: the
   * alarm set is never later than any deadline it was given, and an idle deadline only moves later, so the handler
   * that fires early recomputes and sets the next one.
   */
  private async schedule(deadline: number): Promise<void> {
    const { storage } = this.state;
    const current = await storage.getAlarm();
    if (current === null || deadline < current) await storage.setAlarm(deadline);
  }
}

/** The first moment `attachment`'s socket must be looked at again: its token's end, or a member's idle deadline. */
function deadlineOf(attachment: RoomAttachment): number {
  return attachment.kind === "room"
    ? Math.min(attachment.expiresAt, attachment.lastSeen + attachment.idleMs)
    : attachment.expiresAt;
}

/** The attachment of `socket`, or `undefined` for a socket this object did not set up. */
function attachmentOf(socket: HibernatableWebSocket): RoomAttachment | undefined {
  const value = socket.deserializeAttachment();
  if (typeof value !== "object" || value === null) return undefined;
  const kind = (value as { kind?: unknown }).kind;
  return kind === "channel" || kind === "room" ? (value as RoomAttachment) : undefined;
}

/** A 101 whose socket is accepted and closed at once with `close`, the engine's answer to a refused connect. */
function refused(close: { readonly code: number; readonly reason: string }): Response {
  const { client, server } = openSocketPair();
  server.accept?.();
  server.close(close.code, close.reason);
  return upgradeResponse(client);
}

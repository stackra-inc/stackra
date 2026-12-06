/**
 * Stackra file contract:
 * Purpose: `ROOM_OBJECT_PROTOCOL`, the internal requests between the Worker and its `RealtimeRoomObject`s: the
 *          origin of every internal URL, the header carrying a connect's `RoomAdmission`, the header marking an
 *          accepted connect, the paths of connect, broadcast, register and unregister, the socket tags, the storage
 *          key prefixes and the largest key batch one storage call takes.
 * Boundary: data only. These requests reach an object only through the Worker's own Durable Object binding, never
 *           from the internet; the router removes any client copy of the admission header before forwarding.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */

/** The internal protocol's names. */
export const ROOM_OBJECT_PROTOCOL = {
  /** The origin of internal URLs; only the binding resolves it. */
  origin: "https://realtime-room.internal",
  /** The header holding a connect's admission JSON, percent-encoded. */
  admissionHeader: "x-stackra-realtime-admission",
  /** The header of an accepted connect's answer (`1`); a refused connect's answer has none. */
  joinedHeader: "x-stackra-realtime-joined",
  /** A WebSocket upgrade with an admission. */
  connect: "/connect",
  /** POST: deliver a broadcast to this object's subscribers. */
  broadcast: "/broadcast",
  /** POST: a principal's object records a tenant object where it has subscribers. */
  register: "/register",
  /** POST: a principal's object forgets tenant objects. */
  unregister: "/unregister",
  /** The tag of channel subscriber sockets. */
  channelTag: "channel",
  /** The tag of room member sockets. */
  memberTag: "room",
  /** The prefix of a socket's principal tag (`p:<principalId>`). */
  principalTag: "p:",
  /** Storage: a channel subscriber's session, by peer id. */
  sessionPrefix: "session:",
  /** Storage: a redeemed token id, with its expiry. */
  tokenPrefix: "token:",
  /** Storage: a tenant object registered with a principal's object, with the generation of its last registration. */
  roomPrefix: "rooms:",
  /** Storage: a principal's object's registration counter; each register takes the next generation. */
  generationKey: "registrations",
  /**
   * The most keys one batched storage call takes: workerd refuses a `delete(keys)` of more than 128, so the room
   * object deletes in chunks of this size.
   */
  storageBatch: 128,
} as const;

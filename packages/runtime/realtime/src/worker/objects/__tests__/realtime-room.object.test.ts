/**
 * Stackra file contract:
 * Purpose: unit tests of `RealtimeRoomObject`: a channel subscriber is accepted under its tags with its session stored
 *          and hears only the broadcasts its session may receive; a room member is welcomed with a stamped identity and
 *          a key, its messages relay to the others (never itself), a viewer's update is refused `forbidden`, a member
 *          over the size or rate cap is closed 4429 and announced `left`, and malformed, binary or subscriber messages
 *          are ignored; a token is redeemed once, an expired one and a full room are refused with the engine's codes;
 *          presence, sessions and rate windows survive hibernation (a new instance over the same state); the alarm
 *          closes idle members (4408) and expired tokens (4001), sweeps spent token ids and orphaned sessions, and is
 *          set to the earliest deadline, sweeping more than one storage batch of keys; a closed socket leaves once; a
 *          principal's object keeps its registrations, and an unregister keeps a room that registered again after the
 *          broadcast listed it; malformed internal requests answer 400, 404 or 426.
 * Boundary: test only; the WebSocket pair is the in-memory fake, the state is `FakeState`, and `Date` is faked.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0346 (decisions 1 and 3 to 6).
 */
import { Realm } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import type { RealtimeSession } from "#contracts/types/realtime-session.type";
import type { RealtimeTokenClaims } from "#contracts/types/realtime-token-claims.type";
import { FakeState } from "#worker/__tests__/fixtures/fake-room-objects.fixture";
import { type FakeSocket, socketOf } from "#worker/__tests__/fixtures/fake-socket-pair.fixture";
import { ROOM_OBJECT_PROTOCOL as P } from "#worker/constants/room-object-protocol.constant";
import { RealtimeRoomObject } from "#worker/objects/realtime-room.object";
import type { RoomCaps } from "#worker/types/room-caps.type";

vi.mock("#worker/functions/open-socket-pair.function", async () => ({
  openSocketPair: (await import("#worker/__tests__/fixtures/fake-socket-pair.fixture"))
    .fakeOpenSocketPair,
}));

vi.mock("#worker/functions/upgrade-response.function", async () => ({
  upgradeResponse: (await import("#worker/__tests__/fixtures/fake-socket-pair.fixture"))
    .fakeUpgradeResponse,
}));

const T0 = Date.parse("2026-12-06T10:00:00.000Z");

const CAPS: RoomCaps = {
  maxMembers: 3,
  maxMessageBytes: 64,
  maxMessagesPerSecond: 3,
  idleCloseSeconds: 60,
};

const STAFF: RealtimeSession = {
  principalId: "usr_a",
  scopeId: "ten_1",
  realm: Realm.Staff,
  permissions: ["orders.order.read"],
};

let issued = 0;

/** Channel claims for `session`, expiring after `lifetime` milliseconds. */
function channelClaims(session: RealtimeSession = STAFF, lifetime = 900_000): RealtimeTokenClaims {
  issued += 1;
  return { kind: "channel", id: `tok_${issued}`, expiresAt: Date.now() + lifetime, session };
}

/** Room claims for `principalId` on `pag_1`. */
function roomClaims(principalId: string, mayEdit = true, lifetime = 900_000): RealtimeTokenClaims {
  issued += 1;
  return {
    kind: "room",
    id: `tok_${issued}`,
    expiresAt: Date.now() + lifetime,
    session: { principalId, scopeId: "ten_1", realm: Realm.Staff, permissions: [] },
    document: "pag_1",
    mayEdit,
  };
}

/** The connect request of `claims`. */
function connectOf(claims: RealtimeTokenClaims, caps: RoomCaps = CAPS): Request {
  return new Request(`${P.origin}${P.connect}`, {
    headers: {
      upgrade: "websocket",
      [P.admissionHeader]: encodeURIComponent(JSON.stringify({ claims, room: "test-room", caps })),
    },
  });
}

/** Connects `claims` to `object` and answers the client socket. */
async function join(
  object: RealtimeRoomObject,
  claims: RealtimeTokenClaims,
  caps?: RoomCaps,
): Promise<FakeSocket> {
  return socketOf(await object.fetch(connectOf(claims, caps)));
}

/** A JSON POST to `path`. */
function post(path: string, body: unknown): Request {
  return new Request(`${P.origin}${path}`, { method: "POST", body: JSON.stringify(body) });
}

/** A paid-order broadcast on `channel`. */
function paid(channel = "tenant.ten_1.orders", permission = "orders.order.read") {
  return { permission, message: { channel, name: "orders.order.paid.v1", id: "evt_1" } };
}

/** Posts a broadcast and reads the answer. */
async function broadcast(object: RealtimeRoomObject, body: unknown): Promise<unknown> {
  return (await object.fetch(post(P.broadcast, body))).json();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("RealtimeRoomObject channel subscribers", () => {
  it("accepts a subscriber under its tags, stores its session and marks the answer joined", async () => {
    const state = new FakeState();
    const object = new RealtimeRoomObject(state, {});
    const response = await object.fetch(connectOf(channelClaims()));
    expect(response.headers.get(P.joinedHeader)).toBe("1");
    expect(state.accepted.map(({ tags }) => tags)).toEqual([["channel", "p:usr_a"]]);
    const sessions = await state.storage.list({ prefix: P.sessionPrefix });
    expect([...sessions.values()]).toEqual([STAFF]);
  });

  it("delivers a broadcast to the sessions that may receive it and counts them", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const staff = await join(object, channelClaims());
    const other = await join(
      object,
      channelClaims({ ...STAFF, principalId: "usr_b", permissions: [] }),
    );
    const customer = await join(
      object,
      channelClaims({ ...STAFF, principalId: "usr_c", realm: Realm.Customer }),
    );
    const answer = await broadcast(object, {
      broadcast: paid(),
      realms: [Realm.Staff],
      principalId: "usr_b",
    });
    expect(answer).toEqual({ reached: 1, present: true, rooms: [], generation: 0 });
    expect(staff.frames()).toEqual([paid().message]);
    expect(other.frames()).toEqual([]);
    expect(customer.frames()).toEqual([]);
  });

  it("delivers a principal's channel to that principal only", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const mine = await join(object, channelClaims());
    const theirs = await join(object, channelClaims({ ...STAFF, principalId: "usr_b" }));
    const answer = await broadcast(object, {
      broadcast: paid("principal.usr_a.inbox"),
      realms: [],
      principalId: "usr_a",
    });
    expect(answer).toEqual({ reached: 1, present: true, rooms: [], generation: 0 });
    expect(mine.frames()).toHaveLength(1);
    expect(theirs.frames()).toEqual([]);
  });

  it("ignores what a subscriber sends", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const socket = await join(object, channelClaims());
    await object.webSocketMessage(socket, JSON.stringify({ t: "presence", data: 1 }));
    expect(socket.sent).toEqual([]);
    expect(socket.closed).toBeUndefined();
  });

  it("forgets a closed subscriber and its session", async () => {
    const state = new FakeState();
    const object = new RealtimeRoomObject(state, {});
    const socket = await join(object, channelClaims());
    socket.readyState = 3;
    await object.webSocketClose(socket, 1006, "", false);
    expect((await state.storage.list({ prefix: P.sessionPrefix })).size).toBe(0);
    expect(await broadcast(object, { broadcast: paid(), realms: [Realm.Staff] })).toEqual({
      reached: 0,
      present: false,
      rooms: [],
      generation: 0,
    });
  });

  it("drops a subscriber whose send throws and keeps fanning out", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const broken = await join(object, channelClaims());
    const healthy = await join(object, channelClaims());
    broken.send = () => {
      throw new TypeError("gone");
    };
    expect(await broadcast(object, { broadcast: paid(), realms: [Realm.Staff] })).toMatchObject({
      reached: 1,
    });
    expect(healthy.frames()).toHaveLength(1);
    expect(await broadcast(object, { broadcast: paid(), realms: [Realm.Staff] })).toMatchObject({
      reached: 1,
    });
  });
});

describe("RealtimeRoomObject room members", () => {
  it("welcomes a member with a stamped identity and relays to the others", async () => {
    const state = new FakeState();
    const object = new RealtimeRoomObject(state, {});
    const a = await join(object, roomClaims("usr_a"));
    const b = await join(object, roomClaims("usr_b"));
    expect(state.accepted.map(({ tags }) => tags)).toEqual([
      ["room", "p:usr_a"],
      ["room", "p:usr_b"],
    ]);
    const [welcome] = a.frames() as [
      { t: string; self: { peerId: string; principalId: string }; key: string },
    ];
    expect(welcome).toEqual({
      t: "welcome",
      self: { peerId: expect.any(String), principalId: "usr_a" },
      key: expect.any(String),
    });
    await object.webSocketMessage(a, JSON.stringify({ t: "presence", data: { name: "Ada" } }));
    expect(b.frames().at(-1)).toEqual({ t: "presence", from: welcome.self, data: { name: "Ada" } });
    expect(a.frames()).toHaveLength(1);
  });

  it("refuses a viewer's update and keeps the member", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const viewer = await join(object, roomClaims("usr_a", false));
    const other = await join(object, roomClaims("usr_b"));
    await object.webSocketMessage(viewer, JSON.stringify({ t: "update", data: "AAEC" }));
    expect(viewer.frames().at(-1)).toEqual({ t: "refused", code: "forbidden" });
    expect(other.frames()).toHaveLength(1);
    await object.webSocketMessage(viewer, JSON.stringify({ t: "awareness", data: { x: 1 } }));
    expect(other.frames().at(-1)).toMatchObject({ t: "awareness", data: { x: 1 } });
    expect(viewer.closed).toBeUndefined();
  });

  it("closes an oversized or too-fast member with 4429 and announces it", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const big = await join(object, roomClaims("usr_a"));
    const fast = await join(object, roomClaims("usr_b"));
    const watcher = await join(object, roomClaims("usr_c"));
    await object.webSocketMessage(big, JSON.stringify({ t: "presence", data: "x".repeat(80) }));
    expect(big.closed).toEqual({ code: 4429, reason: "room_limit_reached" });
    expect(watcher.frames().at(-1)).toMatchObject({ t: "left", peer: { principalId: "usr_a" } });
    for (let index = 0; index < 4; index += 1)
      await object.webSocketMessage(fast, JSON.stringify({ t: "presence", data: index }));
    expect(fast.closed).toEqual({ code: 4429, reason: "room_limit_reached" });
    expect(
      watcher.frames().filter((frame) => (frame as { t: string }).t === "presence"),
    ).toHaveLength(3);
    expect(watcher.frames().at(-1)).toMatchObject({ t: "left", peer: { principalId: "usr_b" } });
  });

  it("opens a new rate window each second", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const member = await join(object, roomClaims("usr_a"));
    for (let second = 0; second < 3; second += 1) {
      for (let index = 0; index < 3; index += 1)
        await object.webSocketMessage(member, JSON.stringify({ t: "presence", data: index }));
      vi.advanceTimersByTime(1000);
    }
    expect(member.closed).toBeUndefined();
  });

  it("ignores malformed, binary and unknown messages", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const a = await join(object, roomClaims("usr_a"));
    const b = await join(object, roomClaims("usr_b"));
    await object.webSocketMessage(a, "{not json");
    await object.webSocketMessage(a, new ArrayBuffer(4));
    await object.webSocketMessage(a, JSON.stringify({ t: "welcome", data: 1 }));
    await object.webSocketMessage(a, JSON.stringify({ t: "presence" }));
    expect(b.frames()).toHaveLength(1);
  });

  it("refuses a full room with 4429 and consumes its token", async () => {
    const state = new FakeState();
    const object = new RealtimeRoomObject(state, {});
    const caps = { ...CAPS, maxMembers: 1 };
    await join(object, roomClaims("usr_a"), caps);
    const claims = roomClaims("usr_b");
    const refused = await object.fetch(connectOf(claims, caps));
    expect(refused.headers.get(P.joinedHeader)).toBeNull();
    expect(socketOf(refused)).toMatchObject({
      accepted: true,
      closed: { code: 4429, reason: "room_limit_reached" },
    });
    expect(await state.storage.get(`${P.tokenPrefix}${claims.id}`)).toBe(claims.expiresAt);
  });

  it("announces a member that closed, once", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const a = await join(object, roomClaims("usr_a"));
    const b = await join(object, roomClaims("usr_b"));
    a.readyState = 3;
    await object.webSocketClose(a, 1000, "bye", true);
    await object.webSocketClose(a, 1000, "bye", true);
    await object.webSocketError(a, new Error("reset"));
    expect(b.frames().filter((frame) => (frame as { t: string }).t === "left")).toHaveLength(1);
  });
});

describe("RealtimeRoomObject tokens", () => {
  it("redeems a token once", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const claims = channelClaims();
    await join(object, claims);
    const again = await object.fetch(connectOf(claims));
    expect(socketOf(again).closed).toEqual({ code: 4401, reason: "unauthorised" });
    expect(again.headers.get(P.joinedHeader)).toBeNull();
  });

  it("refuses an expired token", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const socket = await join(object, roomClaims("usr_a", true, -1));
    expect(socket.closed).toEqual({ code: 4401, reason: "unauthorised" });
  });
});

describe("RealtimeRoomObject hibernation", () => {
  it("keeps presence, identities and sessions in a new instance over the same state", async () => {
    const state = new FakeState();
    const before = new RealtimeRoomObject(state, {});
    const a = await join(before, roomClaims("usr_a"));
    const b = await join(before, roomClaims("usr_b"));
    const subscriber = await join(before, channelClaims());
    const self = (a.frames()[0] as { self: unknown }).self;
    const after = new RealtimeRoomObject(state, {});
    await after.webSocketMessage(a, JSON.stringify({ t: "awareness", data: { cursor: 3 } }));
    expect(b.frames().at(-1)).toEqual({ t: "awareness", from: self, data: { cursor: 3 } });
    expect(await broadcast(after, { broadcast: paid(), realms: [Realm.Staff] })).toMatchObject({
      reached: 1,
    });
    expect(subscriber.frames()).toEqual([paid().message]);
  });

  it("keeps a member's rate window across a wake", async () => {
    const state = new FakeState();
    const before = new RealtimeRoomObject(state, {});
    const member = await join(before, roomClaims("usr_a"));
    for (let index = 0; index < 3; index += 1)
      await before.webSocketMessage(member, JSON.stringify({ t: "presence", data: index }));
    await new RealtimeRoomObject(state, {}).webSocketMessage(
      member,
      JSON.stringify({ t: "presence", data: 3 }),
    );
    expect(member.closed).toEqual({ code: 4429, reason: "room_limit_reached" });
  });
});

describe("RealtimeRoomObject alarm", () => {
  it("is set to the earliest deadline", async () => {
    const state = new FakeState();
    const object = new RealtimeRoomObject(state, {});
    await join(object, channelClaims(STAFF, 300_000));
    expect(state.storage.alarm).toBe(T0 + 300_000);
    await join(object, roomClaims("usr_b"));
    expect(state.storage.alarm).toBe(T0 + 60_000);
  });

  it("closes idle members with 4408 and announces them, keeping an active one", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const idle = await join(object, roomClaims("usr_a"));
    const active = await join(object, roomClaims("usr_b"));
    vi.advanceTimersByTime(30_000);
    await object.webSocketMessage(active, JSON.stringify({ t: "presence", data: 1 }));
    vi.advanceTimersByTime(30_000);
    await object.alarm();
    expect(idle.closed).toEqual({ code: 4408, reason: "idle" });
    expect(active.closed).toBeUndefined();
    expect(active.frames().at(-1)).toMatchObject({ t: "left", peer: { principalId: "usr_a" } });
  });

  it("closes expired tokens with 4001, sweeps spent token ids and orphaned sessions, and reschedules", async () => {
    const state = new FakeState();
    const object = new RealtimeRoomObject(state, {});
    const short = await join(object, channelClaims(STAFF, 10_000));
    const long = await join(object, channelClaims(STAFF, 900_000));
    await state.storage.put(`${P.sessionPrefix}orphan`, STAFF);
    vi.advanceTimersByTime(10_000);
    await object.alarm();
    expect(short.closed).toEqual({ code: 4001, reason: "token_expired" });
    expect(long.closed).toBeUndefined();
    expect([...(await state.storage.list({ prefix: P.tokenPrefix })).keys()]).toHaveLength(1);
    expect((await state.storage.list({ prefix: P.sessionPrefix })).size).toBe(1);
    expect(state.storage.alarm).toBe(T0 + 900_000);
  });

  it("sweeps more spent token ids and orphaned sessions than one storage batch takes", async () => {
    const state = new FakeState();
    const object = new RealtimeRoomObject(state, {});
    for (let index = 0; index < 150; index += 1) {
      await state.storage.put(`${P.tokenPrefix}spent_${index}`, T0 + 1000);
      await state.storage.put(`${P.sessionPrefix}orphan_${index}`, STAFF);
    }
    vi.advanceTimersByTime(1000);
    await object.alarm();
    expect((await state.storage.list({ prefix: P.tokenPrefix })).size).toBe(0);
    expect((await state.storage.list({ prefix: P.sessionPrefix })).size).toBe(0);
  });

  it("moves the alarm only earlier on a connect", async () => {
    const state = new FakeState();
    const object = new RealtimeRoomObject(state, {});
    await join(object, roomClaims("usr_a"));
    expect(state.storage.alarm).toBe(T0 + 60_000);
    await join(object, channelClaims(STAFF, 300_000));
    expect(state.storage.alarm).toBe(T0 + 60_000);
  });
});

describe("RealtimeRoomObject internal requests", () => {
  it("keeps a principal's registrations and lists them with a broadcast", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    await object.fetch(post(P.register, { room: "tenant.ten_1" }));
    await object.fetch(post(P.register, { room: "tenant.ten_2" }));
    expect(
      await broadcast(object, { broadcast: paid("principal.usr_a.inbox"), realms: [] }),
    ).toEqual({
      reached: 0,
      present: false,
      rooms: ["tenant.ten_1", "tenant.ten_2"],
      generation: 2,
    });
    await object.fetch(post(P.unregister, { rooms: ["tenant.ten_1"], generation: 2 }));
    expect(
      await broadcast(object, { broadcast: paid("principal.usr_a.inbox"), realms: [] }),
    ).toMatchObject({
      rooms: ["tenant.ten_2"],
    });
  });

  it("keeps a room that registered again after the broadcast that found it empty listed it", async () => {
    const state = new FakeState();
    const object = new RealtimeRoomObject(state, {});
    await object.fetch(post(P.register, { room: "tenant.ten_1" }));
    await object.fetch(post(P.register, { room: "tenant.ten_2" }));
    const listed = (await broadcast(object, {
      broadcast: paid("principal.usr_a.inbox"),
      realms: [],
    })) as { generation: number };
    // A subscriber joins ten_1 and registers while the driver is still asking the tenant objects.
    await object.fetch(post(P.register, { room: "tenant.ten_1" }));
    const answer = await object.fetch(
      post(P.unregister, {
        rooms: ["tenant.ten_1", "tenant.ten_2"],
        generation: listed.generation,
      }),
    );
    expect(await answer.json()).toEqual({ unregistered: 1 });
    const stored = await state.storage.list({ prefix: P.roomPrefix });
    expect([...stored.keys()]).toEqual([`${P.roomPrefix}tenant.ten_1`]);
  });

  it("answers malformed requests with 400, unknown paths with 404 and a plain connect with 426", async () => {
    const object = new RealtimeRoomObject(new FakeState(), {});
    const malformed = new Request(`${P.origin}${P.broadcast}`, { method: "POST", body: "{" });
    expect((await object.fetch(malformed)).status).toBe(400);
    expect((await object.fetch(post(P.broadcast, { broadcast: {} }))).status).toBe(400);
    expect((await object.fetch(post(P.register, {}))).status).toBe(400);
    expect((await object.fetch(post(P.unregister, { rooms: [1], generation: 0 }))).status).toBe(
      400,
    );
    expect((await object.fetch(post(P.unregister, { rooms: ["tenant.ten_1"] }))).status).toBe(400);
    expect((await object.fetch(post("/elsewhere", {}))).status).toBe(404);
    expect((await object.fetch(new Request(`${P.origin}/elsewhere`))).status).toBe(404);
    expect((await object.fetch(new Request(`${P.origin}${P.connect}`))).status).toBe(426);
    const bad = new Request(`${P.origin}${P.connect}`, {
      headers: { upgrade: "websocket", [P.admissionHeader]: "%7Bnot" },
    });
    expect((await object.fetch(bad)).status).toBe(400);
    const shapeless = new Request(`${P.origin}${P.connect}`, {
      headers: { upgrade: "websocket", [P.admissionHeader]: encodeURIComponent("{}") },
    });
    expect((await object.fetch(shapeless)).status).toBe(400);
  });
});

/**
 * Stackra file contract:
 * Purpose: unit tests of `DurableObjectRealtimeDriver`: it is the `RealtimeDriver` port and finds its namespace by the
 *          configured binding, refusing to start without one or beside a token seal other than `hmac`; a tenant channel
 *          goes to the tenant's object only and counts the sessions reached; a principal channel reaches the
 *          principal's own object and every tenant object registered with it, forgets a tenant object that no longer
 *          holds the principal, and logs and skips one that cannot be reached; a malformed channel reaches no one; an
 *          object's error answer rejects the publish; the realms of `realtime.channelRealms` travel with each
 *          broadcast.
 * Boundary: test only; the binding lookup (`cloudflare:workers`) is mocked with an in-memory namespace of real
 *           `RealtimeRoomObject`s over fake state, and the WebSocket pair is the in-memory fake.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decisions 4 and 5).
 */
import { buildConfig } from "@stackra/config";
import { Logger, Realm } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RealtimeConfig } from "#config/realtime.config";
import { RealtimeDriver } from "#contracts/ports/realtime-driver.port";
import type { RealtimeSession } from "#contracts/types/realtime-session.type";
import { FakeRoomNamespace } from "#worker/__tests__/fixtures/fake-room-objects.fixture";
import { type FakeSocket, socketOf } from "#worker/__tests__/fixtures/fake-socket-pair.fixture";
import { ROOM_OBJECT_PROTOCOL as P } from "#worker/constants/room-object-protocol.constant";
import { DurableObjectRealtimeDriver } from "#worker/drivers/durable-object-realtime.driver";
import { roomPost } from "#worker/functions/room-post.function";

/** The Worker's bindings. */
const worker = vi.hoisted(() => ({ bindings: {} as Record<string, unknown> }));

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

vi.mock("#worker/functions/open-socket-pair.function", async () => ({
  openSocketPair: (await import("#worker/__tests__/fixtures/fake-socket-pair.fixture"))
    .fakeOpenSocketPair,
}));

vi.mock("#worker/functions/upgrade-response.function", async () => ({
  upgradeResponse: (await import("#worker/__tests__/fixtures/fake-socket-pair.fixture"))
    .fakeUpgradeResponse,
}));

/** A logger that records its warnings. */
class RecordingLogger extends Logger {
  readonly warnings: [string, Readonly<Record<string, unknown>> | undefined][] = [];

  debug(): void {}

  info(): void {}

  warn(event: string, fields?: Readonly<Record<string, unknown>>): void {
    this.warnings.push([event, fields]);
  }

  error(): void {}
}

/** A staff session of `principalId` in `scopeId` holding `orders.order.read`. */
function sessionOf(principalId: string, scopeId?: string): RealtimeSession {
  return {
    principalId,
    ...(scopeId === undefined ? {} : { scopeId }),
    realm: Realm.Staff,
    permissions: ["orders.order.read"],
  };
}

let issued = 0;

/** Connects a subscriber with `session` to the object named `room`, as the router would. */
async function subscribe(
  rooms: FakeRoomNamespace,
  room: string,
  session: RealtimeSession,
): Promise<FakeSocket> {
  issued += 1;
  const admission = {
    claims: { kind: "channel", id: `tok_${issued}`, expiresAt: Date.now() + 60_000, session },
    room,
    caps: {
      maxMembers: 50,
      maxMessageBytes: 65_536,
      maxMessagesPerSecond: 20,
      idleCloseSeconds: 60,
    },
  };
  const request = new Request(`${P.origin}${P.connect}`, {
    headers: {
      upgrade: "websocket",
      [P.admissionHeader]: encodeURIComponent(JSON.stringify(admission)),
    },
  });
  return socketOf(await rooms.get(rooms.idFromName(room)).fetch(request));
}

/** A driver over a fresh namespace bound as `ROOMS`. */
function setup(realms: Realm[] = [Realm.Staff]) {
  const rooms = new FakeRoomNamespace();
  worker.bindings = { ROOMS: rooms };
  const logger = new RecordingLogger();
  const config = buildConfig(RealtimeConfig, {
    values: {
      driver: "durable_object",
      tokenSeal: "hmac",
      channelRealms: realms,
      durableObject: { binding: "ROOMS", path: "/realtime" },
    },
  });
  return { rooms, logger, driver: new DurableObjectRealtimeDriver(config, logger) };
}

/** A paid-order broadcast on `channel`. */
function paid(channel: string) {
  return {
    permission: "orders.order.read",
    message: { channel, name: "orders.order.paid.v1", id: "evt_1" },
  };
}

describe("DurableObjectRealtimeDriver", () => {
  it("is the realtime driver port and refuses to start without its binding", () => {
    const { driver } = setup();
    expect(driver).toBeInstanceOf(RealtimeDriver);
    worker.bindings = { ROOMS: { not: "a namespace" } };
    const config = buildConfig(RealtimeConfig, {
      values: {
        driver: "durable_object",
        tokenSeal: "hmac",
        durableObject: { binding: "ROOMS", path: "/realtime" },
      },
    });
    expect(() => new DurableObjectRealtimeDriver(config, new RecordingLogger())).toThrow(
      /realtime\.durableObject\.binding names "ROOMS"/,
    );
  });

  it("refuses to start with the process token seal, whose tokens no room object can redeem", () => {
    worker.bindings = { ROOMS: new FakeRoomNamespace() };
    const config = buildConfig(RealtimeConfig, {
      values: { driver: "durable_object", durableObject: { binding: "ROOMS", path: "/realtime" } },
    });
    expect(() => new DurableObjectRealtimeDriver(config, new RecordingLogger())).toThrow(
      /realtime\.tokenSeal is "process"/,
    );
  });

  it("sends a tenant channel to the tenant's object and counts the sessions reached", async () => {
    const { rooms, driver } = setup();
    const first = await subscribe(rooms, "tenant.ten_1", sessionOf("usr_a", "ten_1"));
    const second = await subscribe(rooms, "tenant.ten_1", sessionOf("usr_b", "ten_1"));
    const elsewhere = await subscribe(rooms, "tenant.ten_2", sessionOf("usr_c", "ten_2"));
    expect(await driver.publish(paid("tenant.ten_1.orders"))).toBe(2);
    expect(first.frames()).toEqual([paid("tenant.ten_1.orders").message]);
    expect(second.frames()).toHaveLength(1);
    expect(elsewhere.frames()).toEqual([]);
    expect(rooms.requests.get("tenant.ten_2")?.length).toBe(1);
  });

  it("carries realtime.channelRealms with each broadcast", async () => {
    const { rooms, driver } = setup([Realm.Customer]);
    await subscribe(rooms, "tenant.ten_1", sessionOf("usr_a", "ten_1"));
    expect(await driver.publish(paid("tenant.ten_1.orders"))).toBe(0);
    const [request] = rooms.requests.get("tenant.ten_1")?.slice(-1) ?? [];
    expect(await request?.json()).toMatchObject({ realms: ["customer"] });
  });

  it("reaches a principal in its own object and in the tenant objects registered with it", async () => {
    const { rooms, driver } = setup();
    const platform = await subscribe(rooms, "principal.usr_a", sessionOf("usr_a"));
    const scoped = await subscribe(rooms, "tenant.ten_1", sessionOf("usr_a", "ten_1"));
    const colleague = await subscribe(rooms, "tenant.ten_1", sessionOf("usr_b", "ten_1"));
    await rooms
      .get(rooms.idFromName("principal.usr_a"))
      .fetch(roomPost(P.register, { room: "tenant.ten_1" }));
    expect(await driver.publish(paid("principal.usr_a.inbox"))).toBe(2);
    expect(platform.frames()).toHaveLength(1);
    expect(scoped.frames()).toHaveLength(1);
    expect(colleague.frames()).toEqual([]);
  });

  it("forgets a tenant object that no longer holds the principal", async () => {
    const { rooms, driver } = setup();
    const principal = rooms.get(rooms.idFromName("principal.usr_a"));
    await principal.fetch(roomPost(P.register, { room: "tenant.ten_1" }));
    await principal.fetch(roomPost(P.register, { room: "tenant.ten_2" }));
    await subscribe(rooms, "tenant.ten_2", sessionOf("usr_a", "ten_2"));
    expect(await driver.publish(paid("principal.usr_a.inbox"))).toBe(1);
    const stored = await rooms.state("principal.usr_a").storage.list({ prefix: P.roomPrefix });
    expect([...stored.keys()]).toEqual([`${P.roomPrefix}tenant.ten_2`]);
  });

  it("logs and skips a tenant object that cannot be reached", async () => {
    const { rooms, driver, logger } = setup();
    const principal = rooms.get(rooms.idFromName("principal.usr_a"));
    await principal.fetch(roomPost(P.register, { room: "tenant.ten_1" }));
    await principal.fetch(roomPost(P.register, { room: "tenant.ten_2" }));
    await subscribe(rooms, "tenant.ten_2", sessionOf("usr_a", "ten_2"));
    rooms.failing.add("tenant.ten_1");
    expect(await driver.publish(paid("principal.usr_a.inbox"))).toBe(1);
    expect(logger.warnings).toEqual([
      [
        "realtime.durable_object.room_unreachable",
        { room: "tenant.ten_1", cause: expect.any(TypeError) },
      ],
    ]);
    const stored = await rooms.state("principal.usr_a").storage.list({ prefix: P.roomPrefix });
    expect(stored.size).toBe(2);
  });

  it("reaches no one on a malformed channel", async () => {
    const { rooms, driver } = setup();
    for (const channel of [
      "tenant.ten_1",
      "tenant.ten_1.orders.extra",
      "shop.ten_1.orders",
      "tenant..orders",
    ])
      expect(await driver.publish(paid(channel))).toBe(0);
    expect(rooms.requests.size).toBe(0);
  });

  it("rejects when the audience object answers with an error", async () => {
    const { rooms, driver } = setup();
    const object = rooms.object("tenant.ten_1");
    object.fetch = async () => new Response(null, { status: 500 });
    await expect(driver.publish(paid("tenant.ten_1.orders"))).rejects.toThrow(/answered 500/);
  });
});
